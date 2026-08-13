// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract PraiseBoard is Ownable, ReentrancyGuard {
    uint256 public constant MAX_NOTE_LENGTH = 280;
    
    uint256 public withdrawableBalance;
    uint256 public tipCount;

    event TipSent(address indexed supporter, uint256 amount, string note, uint256 timestamp);

    constructor() Ownable(msg.sender) {}

    function tip(string calldata note) external payable {
        require(msg.value > 0, "Tip must be greater than 0");
        require(bytes(note).length <= MAX_NOTE_LENGTH, "Note exceeds maximum length of 280 bytes");

        withdrawableBalance += msg.value;
        tipCount++;

        emit TipSent(msg.sender, msg.value, note, block.timestamp);
    }

    function withdraw() external onlyOwner nonReentrant {
        uint256 amount = withdrawableBalance;
        require(amount > 0, "No balance to withdraw");

        withdrawableBalance = 0;

        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Withdrawal failed");
    }
}
