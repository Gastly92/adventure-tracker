import Foundation

/// A campaign's state: the character, what
/// they carry, each turn taken and the scene
/// they're in. Stored as JSON in
/// `Campaign.data`. It holds no text, only
/// what was chosen and rolled, so a save
/// reads in the phone's current language.
struct Save: Codable, Equatable {
  var health: Int
  var maxHealth: Int
  var gold: Int
  var items: [Stack]
  var turns: [Turn]
  var scene: Int

  /// A new character at the first scene.
  static func start() -> Self {
    Self(
      health: 10,
      maxHealth: 10,
      gold: 5,
      items: [
        Stack(gear: .lantern, count: 1),
        Stack(gear: .lockpicks, count: 2),
        Stack(gear: .dagger, count: 1),
      ],
      turns: [],
      scene: 0
    )
  }
}

/// Some of one kind of gear: what the
/// character carries, or what an outcome
/// adds (or, counted below zero, takes).
struct Stack: Codable, Equatable,
  Identifiable {
  let gear: Gear
  var count: Int

  var id: Gear { gear }
}

/// One turn taken: the choice, and the d20
/// rolled for it if it had a check.
struct Turn: Codable, Equatable {
  let scene: Int
  let choice: Int
  let roll: Int?
}

/// Things a character can carry.
enum Gear: String, Codable, CaseIterable {
  case lantern, lockpicks, dagger, rope

  var name: String {
    switch self {
    case .lantern:
      String(localized: "Lantern")
    case .lockpicks:
      String(localized: "Lockpicks")
    case .dagger:
      String(localized: "Dagger")
    case .rope:
      String(localized: "Rope")
    }
  }
}

/// The dice.
enum Dice {
  /// A twenty-sided die.
  static func d20() -> Int {
    Int.random(in: 1...20)
  }
}
