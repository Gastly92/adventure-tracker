@testable import OneVeryLastStory
import XCTest

/// A store whose saving can fail.
@MainActor
private final class FakeStore: Saving {
  var fails = false
  var saves = 0

  func save() throws {
    saves += 1
    if fails {
      throw CocoaError(.fileWriteOutOfSpace)
    }
  }
}

@MainActor
final class CampaignTests: XCTestCase {
  private let date = Date(
    timeIntervalSince1970: 0
  )

  func testSample() {
    let campaign = Campaign.sample(at: date)
    XCTAssertEqual(
      campaign.title, "The Watchtower"
    )
    XCTAssertEqual(campaign.created, date)
    XCTAssertEqual(
      campaign.save, Save.start()
    )
    XCTAssertFalse(campaign.data.isEmpty)
  }

  /// A save that can't be read (damaged, or
  /// from a newer version) is never
  /// played: no roll, no write, its bytes
  /// kept.
  func testUnreadableSaveIsLeftAlone() {
    let campaign = Campaign.sample(at: date)
    campaign.data = SeedData.unreadable
    XCTAssertNil(campaign.save)
    let store = FakeStore()
    let played = campaign.play(
      0, saving: store
    ) {
      XCTFail("Rolled an unreadable save")
      return 20
    }
    XCTAssertFalse(played)
    XCTAssertEqual(store.saves, 0)
    XCTAssertEqual(
      campaign.data, SeedData.unreadable
    )
  }

  func testPlaySaves() {
    let campaign = Campaign.sample(at: date)
    let store = FakeStore()
    let played = campaign.play(
      1, saving: store
    )
    XCTAssertTrue(played)
    XCTAssertEqual(store.saves, 1)
    XCTAssertEqual(campaign.save?.scene, 1)
  }

  func testFailedSaveChangesNothing() {
    let campaign = Campaign.sample(at: date)
    let store = FakeStore()
    store.fails = true
    let played = campaign.play(
      0, saving: store
    ) { 20 }
    XCTAssertFalse(played)
    XCTAssertEqual(
      campaign.save, Save.start()
    )
  }
}
