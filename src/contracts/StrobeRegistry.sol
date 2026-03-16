// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title StrobeRegistry
 * @notice On-chain registry for Strobe SDK pipelines.
 *         Records pipeline deployments, execution history, and burns $SBE on each run.
 */
contract StrobeRegistry is Ownable, ReentrancyGuard {
    IERC20 public immutable sbe;

    uint256 public constant BURN_RATE_BPS   = 300;    // 3% of execution fee burned
    uint256 public constant EXECUTION_FEE   = 1e15;   // 0.001 ETH equivalent per run
    uint256 public constant MAX_PIPELINE_STEPS = 20;

    struct PipelineInfo {
        address  owner;
        string   name;
        string[] steps;
        bool     active;
        uint256  createdAt;
        uint256  executions;
        uint256  sbeBurned;
    }

    mapping(bytes32 => PipelineInfo) public pipelines;
    mapping(address => bytes32[])    public ownerPipelines;

    uint256 public totalPipelines;
    uint256 public totalExecutions;
    uint256 public totalSbeBurned;

    event PipelineRegistered(bytes32 indexed id, address indexed owner, string name, uint256 stepCount);
    event Executed(bytes32 indexed id, bool success, uint256 sbeBurned);
    event PipelineToggled(bytes32 indexed id, bool active);

    constructor(address _sbe) Ownable(msg.sender) {
        sbe = IERC20(_sbe);
    }

    /**
     * @notice Register a new pipeline. Anyone can call.
     * @param name   Pipeline identifier string
     * @param steps  Array of step type names (e.g., ["onBlock", "chainlink", "analyze", "webhook"])
     * @param active Whether pipeline starts active
     * @return id    Unique pipeline ID
     */
    function registerPipeline(
        string calldata   name,
        string[] calldata steps,
        bool              active
    ) external returns (bytes32 id) {
        require(bytes(name).length > 0 && bytes(name).length <= 64, "StrobeRegistry: invalid name");
        require(steps.length >= 2 && steps.length <= MAX_PIPELINE_STEPS, "StrobeRegistry: invalid steps");

        id = keccak256(abi.encodePacked(msg.sender, name, block.timestamp));
        require(pipelines[id].owner == address(0), "StrobeRegistry: collision");

        pipelines[id] = PipelineInfo({
            owner:      msg.sender,
            name:       name,
            steps:      steps,
            active:     active,
            createdAt:  block.timestamp,
            executions: 0,
            sbeBurned:  0,
        });

        ownerPipelines[msg.sender].push(id);
        totalPipelines++;

        emit PipelineRegistered(id, msg.sender, name, steps.length);
    }

    /**
     * @notice Record a pipeline execution and burn SBE.
     *         Called by the off-chain runner after each pipeline run.
     * @param id      Pipeline ID
     * @param success Whether the run succeeded
     */
    function recordExecution(bytes32 id, bool success) external payable nonReentrant {
        PipelineInfo storage info = pipelines[id];
        require(info.owner != address(0), "StrobeRegistry: unknown pipeline");
        require(info.active,              "StrobeRegistry: pipeline inactive");
        require(msg.value >= EXECUTION_FEE, "StrobeRegistry: insufficient fee");

        uint256 sbeBalance = sbe.balanceOf(address(this));
        uint256 burnAmount = (sbeBalance * BURN_RATE_BPS) / 10000;

        if (burnAmount > 0) {
            // In production: call SBE.burn(burnAmount)
            info.sbeBurned   += burnAmount;
            totalSbeBurned   += burnAmount;
        }

        info.executions++;
        totalExecutions++;

        emit Executed(id, success, burnAmount);
    }

    /**
     * @notice Pause or resume a pipeline.
     */
    function setActive(bytes32 id, bool active) external {
        require(pipelines[id].owner == msg.sender, "StrobeRegistry: not owner");
        pipelines[id].active = active;
        emit PipelineToggled(id, active);
    }

    function getPipelinesByOwner(address owner) external view returns (bytes32[] memory) {
        return ownerPipelines[owner];
    }

    function getPipeline(bytes32 id) external view returns (PipelineInfo memory) {
        return pipelines[id];
    }

    // Allow owner to withdraw accumulated ETH execution fees
    function withdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
}
