import Foundation
import SwiftData

/// A campaign for tests and screenshots: the
/// sample, one turn in, or one whose save
/// can't be read.
enum SeedData {
  /// The d20 the first turn rolled.
  static let roll = 14

  /// A save from a newer version.
  static let unreadable = Data(
    #"{"version":3}"#.utf8
  )

  /// Adds the sample campaign, started at
  /// `now`, after picking the chest's lock;
  /// or, if `damaged`, with an unreadable
  /// save.
  static func insert(
    into context: ModelContext,
    now: Date = .now,
    damaged: Bool = false
  ) {
    let campaign = Campaign.sample(at: now)
    let played = Save.start().taking(0) {
      roll
    }
    campaign.keep(played)
    if damaged {
      campaign.data = unreadable
    }
    context.insert(campaign)
  }
}
