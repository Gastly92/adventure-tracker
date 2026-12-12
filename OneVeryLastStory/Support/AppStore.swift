import Foundation
import SwiftData

enum AppStore {
  /// Opens the data store: on disk normally,
  /// in memory for UI and snapshot tests.
  static func open(
    inMemory: Bool
  ) throws -> ModelContainer {
    try open(ModelConfiguration(
      isStoredInMemoryOnly: inMemory
    ))
  }

  /// Deletes the store at `url` and
  /// SQLite's side files.
  static func remove(_ url: URL) {
    for end in ["", "-shm", "-wal"] {
      let file = URL(
        fileURLWithPath: url.path() + end
      )
      try? FileManager.default
        .removeItem(at: file)
    }
  }

  /// Opens the store at the latest schema,
  /// migrating older data first (see
  /// `SchemaV2`).
  static func open(
    _ configuration: ModelConfiguration
  ) throws -> ModelContainer {
    try ModelContainer(
      for: Schema(
        versionedSchema: SchemaV2.self
      ),
      migrationPlan: Migrations.self,
      configurations: configuration
    )
  }
}
