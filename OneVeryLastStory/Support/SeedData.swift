import Foundation
import SwiftData

/// A campaign for tests and screenshots: the
/// sample, one turn in.
enum SeedData {
  /// The d20 the first turn rolled.
  static let roll = 14

  /// Adds the sample campaign, started at
  /// `now`, after picking the chest's lock.
  static func insert(
    into context: ModelContext,
    now: Date = .now
  ) {
    let campaign = Campaign.sample(at: now)
    campaign.save = campaign.save.taking(0) {
      roll
    }
    context.insert(campaign)
  }
}
