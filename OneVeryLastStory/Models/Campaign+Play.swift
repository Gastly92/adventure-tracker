import Foundation
import SwiftData

/// Keeps changes for good: the model
/// context, or a fake in tests.
@MainActor
protocol Saving {
  func save() throws
}

extension ModelContext: Saving {}

extension Campaign {
  /// The sample adventure, started at
  /// `date`.
  static func sample(
    at date: Date
  ) -> Campaign {
    let campaign = Campaign(
      title: Sample.title,
      created: date
    )
    campaign.save = .start()
    return campaign
  }

  /// The campaign's state. A save that
  /// can't be read starts over.
  var save: Save {
    get {
      let read = try? JSONDecoder()
        .decode(Save.self, from: data)
      return read ?? .start()
    }
    set {
      let json = try? JSONEncoder()
        .encode(newValue)
      data = json ?? data
    }
  }

  /// Takes choice `index` and keeps it with
  /// `store`. If that fails, the campaign
  /// is left as it was and this returns
  /// false.
  @MainActor
  func play(
    _ index: Int,
    saving store: any Saving,
    roll: () -> Int = Dice.d20
  ) -> Bool {
    let before = data
    save = save.taking(index, roll: roll)
    do {
      try store.save()
      return true
    } catch {
      data = before
      return false
    }
  }
}
