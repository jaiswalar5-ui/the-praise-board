import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;
import helpers from "@nomicfoundation/hardhat-network-helpers";
const { loadFixture } = helpers;
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs.js";

describe("PraiseBoard", function () {
  async function deployPraiseBoardFixture() {
    const [owner, otherAccount, anotherAccount] = await ethers.getSigners();
    const PraiseBoard = await ethers.getContractFactory("PraiseBoard");
    const praiseBoard = await PraiseBoard.deploy();
    return { praiseBoard, owner, otherAccount, anotherAccount };
  }

  describe("Tipping", function () {
    it("Should accept ETH and emit TipSent event with correct args", async function () {
      const { praiseBoard, otherAccount } = await loadFixture(deployPraiseBoardFixture);
      const tipAmount = ethers.parseEther("0.1");
      const note = "Great job!";
      
      const tx = await praiseBoard.connect(otherAccount).tip(note, { value: tipAmount });
      
      await expect(tx)
        .to.emit(praiseBoard, "TipSent")
        .withArgs(otherAccount.address, tipAmount, note, anyValue);
        
      expect(await praiseBoard.withdrawableBalance()).to.equal(tipAmount);
      expect(await praiseBoard.tipCount()).to.equal(1);
    });

    it("Should reject zero ETH tips", async function () {
      const { praiseBoard, otherAccount } = await loadFixture(deployPraiseBoardFixture);
      await expect(praiseBoard.connect(otherAccount).tip("Zero tip", { value: 0 }))
        .to.be.revertedWith("Tip must be greater than 0");
    });

    it("Should reject note longer than MAX_NOTE_LENGTH", async function () {
      const { praiseBoard, otherAccount } = await loadFixture(deployPraiseBoardFixture);
      const longNote = "a".repeat(281);
      await expect(praiseBoard.connect(otherAccount).tip(longNote, { value: ethers.parseEther("0.1") }))
        .to.be.revertedWith("Note exceeds maximum length of 280 bytes");
    });
    
    it("Should accept note exactly MAX_NOTE_LENGTH", async function () {
      const { praiseBoard, otherAccount } = await loadFixture(deployPraiseBoardFixture);
      const exactNote = "a".repeat(280);
      await expect(praiseBoard.connect(otherAccount).tip(exactNote, { value: ethers.parseEther("0.1") }))
        .to.not.be.reverted;
    });
  });

  describe("Withdrawals", function () {
    it("Should allow owner to withdraw balance", async function () {
      const { praiseBoard, owner, otherAccount } = await loadFixture(deployPraiseBoardFixture);
      const tipAmount = ethers.parseEther("1.0");
      
      await praiseBoard.connect(otherAccount).tip("Here is 1 ETH", { value: tipAmount });
      
      await expect(praiseBoard.withdraw()).to.changeEtherBalances(
        [owner, praiseBoard],
        [tipAmount, -tipAmount]
      );
      
      expect(await praiseBoard.withdrawableBalance()).to.equal(0);
    });

    it("Should restrict withdrawal to owner", async function () {
      const { praiseBoard, otherAccount } = await loadFixture(deployPraiseBoardFixture);
      await praiseBoard.connect(otherAccount).tip("Tip", { value: ethers.parseEther("0.1") });
      
      await expect(praiseBoard.connect(otherAccount).withdraw())
        .to.be.revertedWithCustomError(praiseBoard, "OwnableUnauthorizedAccount")
        .withArgs(otherAccount.address);
    });
    
    it("Should revert if there is no balance to withdraw", async function () {
      const { praiseBoard, owner } = await loadFixture(deployPraiseBoardFixture);
      await expect(praiseBoard.withdraw()).to.be.revertedWith("No balance to withdraw");
    });
  });
});
