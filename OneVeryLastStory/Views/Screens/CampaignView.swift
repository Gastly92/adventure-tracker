import SwiftData
import SwiftUI

/// One adventure: the story so far, then
/// what the player can do. Each choice is
/// saved at once; if saving fails, nothing
/// changes and a message says so.
struct CampaignView: View {
  @Environment(\.modelContext)
  private var context
  @State private var failed: Bool

  let campaign: Campaign

  init(
    campaign: Campaign,
    failed: Bool = false
  ) {
    self.campaign = campaign
    _failed = State(initialValue: failed)
  }

  var body: some View {
    let save = campaign.save
    List {
      Section("Story") {
        ForEach(save.story) { line($0) }
      }
      Section {
        choices(save.choices)
        if failed {
          Label(
            """
            Couldn’t save that turn. \
            Nothing changed, so try again.
            """,
            systemImage:
              "exclamationmark.triangle"
          )
          .foregroundStyle(.red)
        }
      } header: {
        if !save.isOver {
          Text("What do you do?")
        }
      } footer: {
        Text(save.footer)
      }
    }
    .navigationTitle(campaign.title)
    .toolbar { toolbar(save) }
  }

  private func line(
    _ line: Line
  ) -> some View {
    Text(line.text)
      .italic(line.isChoice)
      .foregroundStyle(
        line.isChoice ? .secondary : .primary
      )
  }

  private func choices(
    _ labels: [String]
  ) -> some View {
    ForEach(
      labels.indices, id: \.self
    ) { index in
      Button(labels[index]) {
        take(index)
      }
    }
  }

  @ToolbarContentBuilder
  private func toolbar(
    _ save: Save
  ) -> some ToolbarContent {
    ToolbarItemGroup(
      placement: .primaryAction
    ) {
      NavigationLink {
        CharacterView(save: save)
      } label: {
        Label(
          "Character",
          systemImage: "person"
        )
      }
      NavigationLink {
        DiceView(save: save)
      } label: {
        Label("Dice", systemImage: "dice")
      }
    }
  }

  private func take(_ index: Int) {
    failed = !campaign.play(
      index, saving: context
    )
  }
}
