// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "Setline",
    platforms: [.iOS(.v17), .macOS(.v14)],
    targets: [
        .target(name: "Setline", path: "Setline",
                exclude: ["Assets.xcassets", "Views", "Info.plist", "SetlineApp.swift", "Notifications.swift"]),
        .testTarget(name: "SetlineTests", dependencies: ["Setline"], path: "Tests")
    ]
)
