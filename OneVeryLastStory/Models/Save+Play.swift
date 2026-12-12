import Foundation

/// One line of the story so far.
struct Line: Identifiable, Equatable {
  let id: Int
  let text: String
  /// What the player chose, rather than
  /// what happened.
  let isChoice: Bool
}

/// A d20 rolled for a check.
struct Roll: Identifiable, Equatable {
  let turn: Int
  let label: String
  let target: Int
  let result: Int

  var id: Int { turn }

  /// E.g. "Turn 1: Pick the lock".
  var title: String {
    String(
      localized: "Turn \(turn): \(label)"
    )
  }

  /// E.g. "Rolled 14, needed 10: success".
  var detail: String {
    result >= target
      ? String(localized: """
        Rolled \(result), needed \(target): \
        success
        """)
      : String(localized: """
        Rolled \(result), needed \(target): \
        failure
        """)
  }
}

extension Save {
  /// The scene the character is in.
  var beat: Beat { Sample.beat(scene) }

  /// Whether the story has ended.
  var isOver: Bool { beat.choices.isEmpty }

  /// What the player can do now.
  var choices: [String] {
    beat.choices.map(\.label)
  }

  /// The save after taking choice `index`,
  /// rolling a d20 with `roll` if it has a
  /// check. Unchanged for a choice that
  /// isn't there.
  func taking(
    _ index: Int,
    roll: () -> Int
  ) -> Self {
    let all = beat.choices
    guard all.indices.contains(index) else {
      return self
    }
    let choice = all[index]
    let rolled = choice.check.map { _ in
      roll()
    }
    let outcome = choice.outcome(rolled)
    var next = self
    next.gold = max(0, gold + outcome.gold)
    let left = health + outcome.health
    let alive = max(left, 0)
    next.health = min(maxHealth, alive)
    for stack in outcome.items {
      next.add(stack)
    }
    next.turns.append(
      Turn(
        scene: scene,
        choice: index,
        roll: rolled
      )
    )
    next.scene = outcome.next
    return next
  }

  /// Adds (or takes) gear, dropping what
  /// runs out.
  private mutating func add(_ stack: Stack) {
    let gear = stack.gear
    if let slot = items.firstIndex(where: {
      $0.gear == gear
    }) {
      items[slot].count += stack.count
    } else {
      items.append(stack)
    }
    items.removeAll { $0.count < 1 }
  }

  /// The recap: each scene, what the player
  /// chose and what happened, then the scene
  /// now.
  var story: [Line] {
    var lines: [Line] = []
    func add(_ text: String, choice: Bool) {
      lines.append(
        Line(
          id: lines.count,
          text: text,
          isChoice: choice
        )
      )
    }
    for turn in turns {
      guard let choice = Sample.choice(
        for: turn
      ) else { continue }
      let then = Sample.beat(turn.scene)
      add(then.text, choice: false)
      add(choice.label, choice: true)
      let outcome = choice.outcome(turn.roll)
      add(outcome.text, choice: false)
    }
    add(beat.text, choice: false)
    return lines
  }

  /// Every d20 rolled, newest first.
  var rolls: [Roll] {
    var found: [Roll] = []
    for (pos, turn) in turns.enumerated() {
      guard let result = turn.roll,
        let choice = Sample.choice(
          for: turn
        ),
        let check = choice.check
      else { continue }
      let roll = Roll(
        turn: pos + 1,
        label: choice.label,
        target: check.target,
        result: result
      )
      found.insert(roll, at: 0)
    }
    return found
  }

  /// E.g. "8 of 10".
  var healthLabel: String {
    String(
      localized: "\(health) of \(maxHealth)"
    )
  }

  /// How many dice were rolled.
  var rollSummary: String {
    let count = rolls.count
    return rolls.isEmpty
      ? String(localized: "No rolls yet.")
      : String(localized: "\(count) rolls")
  }

  /// Under the choices.
  var footer: String {
    isOver
      ? String(localized: """
        The sample ends here. Tap + in the \
        list to play it again.
        """)
      : String(localized: """
        A scripted sample: it needs no AI \
        and no internet.
        """)
  }
}
