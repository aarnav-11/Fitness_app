import SwiftUI

// The shared artwork uses absolute SVG commands for half of each figure.
private func contour(_ commands: String) -> Path {
    var parts = commands.split(separator: " ").makeIterator()
    func point() -> CGPoint {
        CGPoint(x: Double(parts.next()!)!, y: Double(parts.next()!)!)
    }
    var path = Path()
    while let command = parts.next() {
        switch command {
        case "M": path.move(to: point())
        case "L": path.addLine(to: point())
        case "Q":
            let control = point()
            path.addQuadCurve(to: point(), control: control)
        case "C":
            let first = point(), second = point()
            path.addCurve(to: point(), control1: first, control2: second)
        default: path.closeSubpath()
        }
    }
    return path
}

private let supportingColor = Color(red: 0.47, green: 0.59, blue: 0.29)

struct MuscleMap: View {
    let targets: MuscleTargets

    private static let contours: [(String, Path)] = {
        guard let atlas = MuscleAtlas.shared else { return [] }
        var regions = [("Outline", contour(atlas.outline), contour(atlas.outline))]
        for part in atlas.parts {
            regions.append((part.name, contour(part.front ?? part.both ?? ""), contour(part.back ?? part.both ?? "")))
        }
        return regions.map { name, front, back in
            var pair = Path()
            for sign: CGFloat in [-1, 1] {
                pair.addPath(front, transform: CGAffineTransform(translationX: 65, y: 0).scaledBy(x: sign, y: 1))
                pair.addPath(back, transform: CGAffineTransform(translationX: 205, y: 0).scaledBy(x: sign, y: 1))
            }
            return (name, pair)
        }
    }()

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / 270, size.height / 298)
            context.translateBy(x: (size.width - 270 * scale) / 2, y: (size.height - 298 * scale) / 2)
            context.scaleBy(x: scale, y: scale)
            for (name, shape) in Self.contours {
                let idle = name == "Outline" ? Color(white: 0.19) : Color(white: 0.32)
                let color = targets.primary.contains(name) ? Color.lime : targets.support.contains(name) ? supportingColor : idle
                context.fill(shape, with: .color(color))
            }
        }
        .aspectRatio(270 / 298, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

struct MuscleButton: View {
    let names: [String]
    var summary = false
    @State private var showing = false

    var body: some View {
        let targets = MuscleTargets(names)
        if !targets.primary.isEmpty {
            Button { showing = true } label: {
                if summary {
                    HStack(spacing: 16) {
                        MuscleMap(targets: targets).frame(width: 96, height: 106)
                        VStack(alignment: .leading, spacing: 7) {
                            Text("Muscles worked").font(.headline)
                            Text(targets.primary.joined(separator: " · "))
                                .foregroundStyle(Color.muted).font(.subheadline).lineLimit(3)
                        }
                        Spacer(minLength: 0)
                        Chevron()
                    }.padding(14).card(radius: 22)
                } else {
                    Text("Muscles")
                        .font(.subheadline.weight(.medium)).foregroundStyle(Color.muted).frame(minHeight: 44)
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel(summary ? "Muscles worked, " + targets.primary.joined(separator: ", ") : "Muscles for " + (names.first ?? "exercise"))
            .sheet(isPresented: $showing) {
                MuscleDetail(names: names)
            }
        }
    }
}

struct MuscleDetail: View {
    let names: [String]
    @State private var selected = -1
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let targets = MuscleTargets(selected == -1 ? names : [names[selected]])
        ScrollView {
            VStack(spacing: 18) {
                HStack {
                    Text("Muscles worked").font(.title2.bold())
                    Spacer()
                    Button { dismiss() } label: { RoundIcon(system: "xmark") }
                        .accessibilityLabel("Close muscle map")
                }
                if names.count > 1 {
                    Menu {
                        Picker("Movement", selection: $selected) {
                            Text("Whole workout").tag(-1)
                            ForEach(names.indices, id: \.self) { i in Text(names[i]).tag(i) }
                        }
                    } label: {
                        HStack {
                            Text(selected == -1 ? "Whole workout" : names[selected])
                            Spacer()
                            Image(systemName: "chevron.up.chevron.down")
                        }.font(.headline).padding(15).card(radius: 16)
                    }
                } else {
                    Text(names.first ?? "").font(.headline)
                }
                MuscleMap(targets: targets).frame(maxWidth: 270).padding(.vertical, 4)
                VStack(alignment: .leading, spacing: 14) {
                    legend("Primary", groups: targets.primary, color: .lime)
                    if !targets.support.isEmpty { legend("Supporting", groups: targets.support, color: supportingColor) }
                    if targets.primary.isEmpty { Hint(text: "No muscle map for this movement yet.") }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(18).card(radius: 20)
                Hint(text: "Typical muscle involvement varies with technique and equipment.")
            }.padding(.horizontal, 20).padding(.vertical, 24)
        }
        .buttonStyle(.plain).background(Color.canvas).presentationDragIndicator(.visible)
    }

    @ViewBuilder private func legend(_ label: String, groups: [String], color: Color) -> some View {
        if !groups.isEmpty {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Circle().fill(color).frame(width: 10, height: 10)
                VStack(alignment: .leading, spacing: 4) {
                    Text(label).font(.caption.weight(.medium)).foregroundStyle(Color.muted)
                    Text(groups.joined(separator: " · ")).font(.body.weight(.medium))
                }
            }
        }
    }
}
