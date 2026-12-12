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
    XCTAssertEqual(campaign.save, .start())
    XCTAssertFalse(campaign.data.isEmpty)
  }

  func testUnreadableSaveStartsOver() {
    let campaign = Campaign(
      title: "Old", created: date
    )
    campaign.data = Data("nope".utf8)
    XCTAssertEqual(campaign.save, .start())
  }

  func testPlaySaves() {
    let campaign = Campaign.sample(at: date)
    let store = FakeStore()
    let played = campaign.play(
      1, saving: store
    )
    XCTAssertTrue(played)
    XCTAssertEqual(store.saves, 1)
    XCTAssertEqual(campaign.save.scene, 1)
  }

  func testFailedSaveChangesNothing() {
    let campaign = Campaign.sample(at: date)
    let store = FakeStore()
    store.fails = true
    let played = campaign.play(
      0, saving: store
    ) { 20 }
    XCTAssertFalse(played)
    XCTAssertEqual(campaign.save, .start())
  }
}
