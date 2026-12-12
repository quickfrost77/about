// swift-tools-version:5.9
// Builds the platform-independent core (models, timer maths, streaks, free-tier
// rules) so it can be tested with `swift test` on macOS or Linux without Xcode.
// The iOS app itself is generated from project.yml with XcodeGen.
import PackageDescription

let package = Package(
    name: "BloomfastCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "BloomfastCore", targets: ["BloomfastCore"])],
    targets: [
        .target(name: "BloomfastCore", path: "Bloomfast/Core"),
        .testTarget(name: "BloomfastCoreTests", dependencies: ["BloomfastCore"], path: "BloomfastTests"),
    ]
)
