// swift-tools-version:5.9
// Builds the platform-independent core (models, timer maths, streaks, free-tier
// rules) so it can be tested with `swift test` on macOS or Linux without Xcode.
// The iOS app itself is generated from project.yml with XcodeGen.
import PackageDescription

let package = Package(
    name: "FastwellCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "FastwellCore", targets: ["FastwellCore"])],
    targets: [
        .target(name: "FastwellCore", path: "Fastwell/Core"),
        .testTarget(name: "FastwellCoreTests", dependencies: ["FastwellCore"], path: "FastwellTests"),
    ]
)
