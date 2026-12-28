import SwiftUI

enum ProgressShape: String, CaseIterable {
    case pills = "Pills", circles = "Circles", cube = "Cube", petals = "Petals"
    case tiles = "Tiles", ticks = "Ticks", radar = "Radar", split = "Split"
    case dots = "Dots", columns = "Columns", stripes = "Stripes", dials = "Dials"

    var wide: Bool { self == .pills || self == .dots || self == .dials }
}

struct ProgressDesign: RawRepresentable, Equatable {
    static let labels = ["Protein", "Carbs", "Fat", "Face", "Workout"]
    static let palettes: [(name: String, colors: [UInt32])] = [
        ("Setline", [0xD3FA72, 0xB6A1FF, 0xFFA778, 0xFF8BBF, 0x65D7FF]),
        ("Mono",    [0xF5F4EF, 0xB5B5BE, 0x858792, 0xC8C8D0, 0xFFFFFF]),
        ("Dusk",    [0xFFB783, 0xBFABFB, 0x82CFBE, 0xFF96B4, 0x94C6FF]),
        ("Berry",   [0xF299B4, 0xF5D48D, 0x9DADF5, 0xDE9FF9, 0x81D4D9]),
        ("Moss",    [0xC5DC96, 0x85B3C4, 0xE8C2AB, 0xD2ACCE, 0x88D7B7]),
        ("Sand",    [0xF6DEAD, 0xD8966E, 0xC09FB8, 0xFDAE97, 0xA1C5DB]),
        ("Ember",   [0xFF6D29, 0xFFB589, 0xFFF1DD, 0xFF95A3, 0xBABABA]),
        ("Fitness", [0xFA114F, 0xA6FF00, 0x00FFF6, 0xFF8BBF, 0x65D7FF])
    ]

    var shape = ProgressShape.pills
    var colors = palettes[0].colors

    init() {}

    init?(rawValue: String) {
        let parts = rawValue.components(separatedBy: "|")
        guard parts.count == Self.labels.count + 1, let shape = ProgressShape(rawValue: parts[0]) else { return nil }
        let colors = parts.dropFirst().compactMap { part -> UInt32? in
            guard part.count == 7, part.hasPrefix("#") else { return nil }
            return UInt32(part.dropFirst(), radix: 16)
        }
        guard colors.count == Self.labels.count else { return nil }
        self.shape = shape
        self.colors = colors
    }

    var rawValue: String {
        ([shape.rawValue] + colors.map { String(format: "#%06X", $0) }).joined(separator: "|")
    }

    static func color(_ rgb: UInt32) -> Color {
        Color(red: Double(rgb >> 16) / 255, green: Double(rgb >> 8 & 255) / 255, blue: Double(rgb & 255) / 255)
    }

    subscript(index: Int) -> Color {
        get { Self.color(colors[index]) }
        set {
            let c = newValue.resolve(in: EnvironmentValues())
            func byte(_ component: Float) -> UInt32 {
                UInt32((min(1, max(0, component)) * 255).rounded())
            }
            colors[index] = byte(c.red) << 16 | byte(c.green) << 8 | byte(c.blue)
        }
    }

    var face: Color { self[3] }
    var workout: Color { self[4] }
}

private struct ProgressDesignKey: EnvironmentKey {
    static let defaultValue = ProgressDesign()
}

extension EnvironmentValues {
    var progressDesign: ProgressDesign {
        get { self[ProgressDesignKey.self] }
        set { self[ProgressDesignKey.self] = newValue }
    }
}

struct DesignGallery: View {
    @Binding var design: ProgressDesign
    let done: () -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    private var columns: [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: 8), count: typeSize.isAccessibilitySize ? 2 : 4)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                ProgressMark.sample(large: true)
                    .frame(height: 106).frame(maxWidth: .infinity).padding(.vertical, 14).card(radius: 23)
                section("Shape")
                LazyVGrid(columns: columns, spacing: 8) {
                    ForEach(ProgressShape.allCases, id: \.self) { shape in
                        choice(shape.rawValue, selected: design.shape == shape, action: { design.shape = shape }) {
                            ProgressMark.sample(shape: shape).frame(height: 38)
                        }
                    }
                }
                section("Palette", value: ProgressDesign.palettes.first { $0.colors == design.colors }?.name ?? "Custom")
                LazyVGrid(columns: columns, spacing: 8) {
                    ForEach(ProgressDesign.palettes, id: \.name) { palette in
                        choice(palette.name, selected: design.colors == palette.colors, action: { design.colors = palette.colors }) {
                            HStack(spacing: 3) {
                                ForEach(0..<3) { i in
                                    Circle().fill(ProgressDesign.color(palette.colors[i])).frame(width: 14, height: 14)
                                }
                            }
                        }
                    }
                }
                HStack {
                    section("Custom colors")
                    Button("Reset design") { design = ProgressDesign() }.font(.subheadline)
                }
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 2), count: typeSize.isAccessibilitySize ? 2 : 5)) {
                    ForEach(ProgressDesign.labels.indices, id: \.self) { i in
                        VStack(spacing: 7) {
                            ColorPicker(ProgressDesign.labels[i], selection: $design[i], supportsOpacity: false)
                                .labelsHidden()
                            Text(ProgressDesign.labels[i]).font(.caption).accessibilityHidden(true)
                        }
                    }
                }
            }
            .environment(\.progressDesign, design)
            .padding(.horizontal, 18).padding(.vertical)
        }
        .background(Color.canvas)
        .pageTitle("Design gallery")
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done", action: done) } }
    }

    private func section(_ title: String, value: String = "") -> some View {
        HStack {
            Text(title).accessibilityAddTraits(.isHeader)
            Spacer()
            if !value.isEmpty { Text(value) }
        }
        .font(.subheadline).foregroundStyle(Color.muted).padding(.top, 5)
    }

    private func choice<Art: View>(_ name: String, selected: Bool, action: @escaping () -> Void,
                                   @ViewBuilder art: () -> Art) -> some View {
        Button(action: action) {
            VStack(spacing: 7) {
                art()
                Text(name).font(.caption.weight(.medium)).lineLimit(1).minimumScaleFactor(0.75)
            }
            .frame(maxWidth: .infinity).padding(.vertical, 10)
            .background(selected ? Color.raised : Color.panel, in: RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(selected ? 1 : 0), lineWidth: 1.6))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
