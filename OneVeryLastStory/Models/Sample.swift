import Foundation

/// A scene: what's happening, and what the
/// player can do. No choices ends the story.
struct Beat {
  let text: String
  var choices: [Choice] = []
}

/// Something the player can do, with a d20
/// check if it can fail.
struct Choice {
  let label: String
  let pass: Outcome
  var check: Check?

  /// What happens with this roll (`nil`
  /// when there was no check).
  func outcome(_ roll: Int?) -> Outcome {
    guard let check, let roll,
      roll < check.target
    else { return pass }
    return check.fail
  }
}

/// A roll to beat: a d20 under `target`
/// fails.
struct Check {
  let target: Int
  let fail: Outcome
}

/// What a choice leads to: the text, the
/// changes to the character, and the next
/// scene.
struct Outcome {
  let text: String
  var gold = 0
  var health = 0
  var items: [Stack] = []
  let next: Int
}

/// The scripted sample adventure: it stands
/// in for the AI game master, so it can be
/// played with no account or internet.
enum Sample {
  static var title: String {
    String(localized: "The Watchtower")
  }

  /// Scene `index`, or the last scene if
  /// there's none with that number.
  static func beat(_ index: Int) -> Beat {
    let all = beats
    let last = all.count - 1
    return all[min(max(index, 0), last)]
  }

  /// The choice a turn took, if the story
  /// still has it.
  static func choice(
    for turn: Turn
  ) -> Choice? {
    let all = beat(turn.scene).choices
    let index = turn.choice
    return all.indices.contains(index)
      ? all[index] : nil
  }

  private static var beats: [Beat] {
    [tower, stranger, end]
  }

  private static var tower: Beat {
    Beat(
      text: String(localized: """
        Rain drums on the roof of an old \
        watchtower. By the cold hearth \
        sits an iron chest, and stairs \
        climb into the dark.
        """),
      choices: [lock, stairs]
    )
  }

  private static var lock: Choice {
    Choice(
      label: String(
        localized: "Pick the chest’s lock"
      ),
      pass: Outcome(
        text: String(localized: """
          The lock clicks open. Inside are \
          five gold coins and a coil of \
          rope. You take them and climb the \
          stairs.
          """),
        gold: 5,
        items: [
          Stack(gear: .rope, count: 1),
        ],
        next: 1
      ),
      check: Check(
        target: 10,
        fail: Outcome(
          text: String(localized: """
            A lockpick snaps and the chest \
            stays shut. You give up and \
            climb the stairs.
            """),
          items: [
            Stack(
              gear: .lockpicks, count: -1
            ),
          ],
          next: 1
        )
      )
    )
  }

  private static var stairs: Choice {
    Choice(
      label: String(
        localized: "Climb the stairs"
      ),
      pass: Outcome(
        text: String(localized: """
          You leave the chest and climb the \
          creaking stairs.
          """),
        next: 1
      )
    )
  }

  private static var stranger: Beat {
    Beat(
      text: String(localized: """
        At the top, a stranger sits by a \
        candle. “Stay,” they say. “Let me \
        tell you one very last story.”
        """),
      choices: [listen, dagger]
    )
  }

  private static var listen: Choice {
    Choice(
      label: String(
        localized: "Listen to the story"
      ),
      pass: Outcome(
        text: String(localized: """
          They tell of a lantern that never \
          goes out. When you look up, they \
          are gone, and three gold coins \
          glint on their chair.
          """),
        gold: 3,
        next: 2
      )
    )
  }

  private static var dagger: Choice {
    Choice(
      label: String(
        localized: "Draw your dagger"
      ),
      pass: Outcome(
        text: String(localized: """
          The stranger laughs, blows out \
          the candle, and is gone.
          """),
        next: 2
      ),
      check: Check(
        target: 12,
        fail: Outcome(
          text: String(localized: """
            You lunge, slip on the top step \
            and fall hard. When you get up, \
            the stranger is gone.
            """),
          health: -2,
          next: 2
        )
      )
    )
  }

  private static var end: Beat {
    Beat(
      text: String(localized: """
        The tower is quiet. Only the rain \
        is left.
        """)
    )
  }
}
