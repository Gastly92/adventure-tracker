import Foundation
import SwiftData

/// The stored data as the first build
/// (0.0.1, the template's sample) wrote it.
/// Frozen: never edit these models.
enum SchemaV1: VersionedSchema {
  static var versionIdentifier:
    Schema.Version {
    Schema.Version(1, 0, 0)
  }

  static var models:
    [any PersistentModel.Type] {
    [Item.self]
  }
}

/// The stored data since 0.2.0: campaigns.
/// Frozen from the first App Store release
/// on. To change a stored model, copy the
/// models into a `SchemaV3` (the new shape),
/// point the aliases below at it, add it and
/// a V2 → V3 stage to `Migrations`, and
/// add a test that a V2 store opens
/// (`StoreTests`).
enum SchemaV2: VersionedSchema {
  static var versionIdentifier:
    Schema.Version {
    Schema.Version(2, 0, 0)
  }

  static var models:
    [any PersistentModel.Type] {
    [Campaign.self]
  }
}

/// The models the app uses: the latest
/// schema's.
typealias Campaign = SchemaV2.Campaign

/// Every stored-data version, oldest first,
/// and the steps between them.
enum Migrations: SchemaMigrationPlan {
  static var schemas:
    [any VersionedSchema.Type] {
    [SchemaV1.self, SchemaV2.self]
  }

  /// V1 → V2 drops the template's sample
  /// items, which only test builds had.
  static var stages: [MigrationStage] {
    [
      .lightweight(
        fromVersion: SchemaV1.self,
        toVersion: SchemaV2.self
      ),
    ]
  }
}

extension SchemaV1 {
  /// The template's sample: something the
  /// user kept a list of.
  @Model
  final class Item {
    var title: String = ""
    var created = Date.now

    init(title: String, created: Date) {
      self.title = title
      self.created = created
    }
  }
}

extension SchemaV2 {
  /// One adventure: its title, when it
  /// started, and its state (`Save`, as
  /// JSON, so the story can grow without a
  /// migration).
  ///
  /// Follows CloudKit's rules so iCloud sync
  /// can be added later without a migration:
  /// every property has a default,
  /// relationships are optional, and nothing
  /// is unique.
  @Model
  final class Campaign {
    var title: String = ""
    var created = Date.now
    var data = Data()

    init(title: String, created: Date) {
      self.title = title
      self.created = created
    }
  }
}
