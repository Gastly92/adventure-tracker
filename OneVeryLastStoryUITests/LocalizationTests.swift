import XCTest

/// Every screen's visible text is
/// translatable (see `LocalizationCheck`).
final class LocalizationTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testEveryScreen() {
    let check = LocalizationCheck(
      // The system's own text: an error
      // description.
      systemIDs: ["errorDetails"]
    )
    check.run(ScreenID.allCases)
  }
}
