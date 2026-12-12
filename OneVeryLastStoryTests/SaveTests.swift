@testable import OneVeryLastStory
import XCTest

final class SaveTests: XCTestCase {
  /// A die that must not be rolled.
  private func noRoll() -> Int {
    XCTFail("Rolled without a check")
    return 0
  }

  func testStart() {
    let save = Save.start()
    XCTAssertEqual(
      save.healthLabel, "10 of 10"
    )
    XCTAssertEqual(save.gold, 5)
    XCTAssertEqual(
      save.items.map(\.id),
      [.lantern, .lockpicks, .dagger]
    )
    XCTAssertFalse(save.isOver)
    XCTAssertEqual(
      save.choices,
      [
        "Pick the chest’s lock",
        "Climb the stairs",
      ]
    )
    XCTAssertEqual(
      save.rollSummary, "No rolls yet."
    )
    XCTAssertEqual(
      save.footer,
      "A scripted sample: it needs no AI "
        + "and no internet."
    )
    XCTAssertEqual(save.story.count, 1)
  }

  func testPassedCheck() {
    let save = Save.start().taking(0) { 10 }
    XCTAssertEqual(save.gold, 10)
    XCTAssertEqual(save.scene, 1)
    XCTAssertEqual(
      save.items.last,
      Stack(gear: .rope, count: 1)
    )
    XCTAssertEqual(
      save.turns,
      [Turn(scene: 0, choice: 0, roll: 10)]
    )
    let roll = save.rolls.first
    XCTAssertEqual(
      roll?.title,
      "Turn 1: Pick the chest’s lock"
    )
    XCTAssertEqual(
      roll?.detail,
      "Rolled 10, needed 10: success"
    )
    XCTAssertEqual(roll?.id, 1)
    XCTAssertEqual(
      save.rollSummary, "1 roll"
    )
  }

  func testFailedCheckTakesGear() {
    let once = Save.start().taking(0) { 9 }
    XCTAssertEqual(once.gold, 5)
    XCTAssertEqual(once.items[1].count, 1)
    XCTAssertEqual(
      once.rolls.first?.detail,
      "Rolled 9, needed 10: failure"
    )
    var again = once
    again.scene = 0
    let twice = again.taking(0) { 1 }
    XCTAssertEqual(
      twice.items.map(\.id),
      [.lantern, .dagger]
    )
    XCTAssertEqual(
      twice.rolls.map(\.turn), [2, 1]
    )
    XCTAssertEqual(
      twice.rollSummary, "2 rolls"
    )
  }

  func testNoCheckRollsNothing() {
    let save = Save.start()
      .taking(1, roll: noRoll)
    XCTAssertEqual(save.scene, 1)
    XCTAssertNil(save.turns.first?.roll)
    XCTAssertTrue(save.rolls.isEmpty)
    let story = save.story
    XCTAssertEqual(story.count, 4)
    XCTAssertEqual(
      story.map(\.isChoice),
      [false, true, false, false]
    )
    XCTAssertEqual(
      story.map(\.id), [0, 1, 2, 3]
    )
    XCTAssertEqual(
      story[1].text, "Climb the stairs"
    )
    XCTAssertTrue(
      story[3].text.contains("stranger")
    )
  }

  func testMissingChoiceChangesNothing() {
    let save = Save.start()
    XCTAssertEqual(
      save.taking(5, roll: noRoll), save
    )
    XCTAssertEqual(
      save.taking(-1, roll: noRoll), save
    )
  }

  func testHurtAndTheEnd() {
    var save = Save.start()
    save.scene = 1
    save.health = 1
    let hurt = save.taking(1) { 11 }
    XCTAssertEqual(hurt.health, 0)
    XCTAssertEqual(
      hurt.healthLabel, "0 of 10"
    )
    XCTAssertTrue(hurt.isOver)
    XCTAssertTrue(hurt.choices.isEmpty)
    XCTAssertEqual(
      hurt.footer,
      "The sample ends here. Tap + in the "
        + "list to play it again."
    )
    let safe = save.taking(1) { 12 }
    XCTAssertEqual(safe.health, 1)
    let listened = save.taking(
      0, roll: noRoll
    )
    XCTAssertEqual(listened.gold, 8)
    XCTAssertTrue(listened.isOver)
  }

  func testMissingSceneIsTheEnd() {
    var save = Save.start()
    save.scene = 99
    XCTAssertTrue(save.isOver)
    save.scene = -1
    XCTAssertFalse(save.isOver)
  }

  /// A turn the story no longer has (a
  /// newer save, say) is skipped.
  func testUnknownTurnIsSkipped() {
    var save = Save.start()
    save.turns = [
      Turn(scene: 0, choice: 7, roll: 3),
      Turn(scene: 0, choice: 1, roll: 3),
    ]
    XCTAssertTrue(save.rolls.isEmpty)
    XCTAssertEqual(save.story.count, 4)
  }

  func testGearNames() {
    XCTAssertEqual(
      Gear.allCases.map(\.name),
      [
        "Lantern", "Lockpicks",
        "Dagger", "Rope",
      ]
    )
  }

  func testD20() {
    for _ in 0..<100 {
      XCTAssertTrue(
        (1...20).contains(Dice.d20())
      )
    }
  }
}
