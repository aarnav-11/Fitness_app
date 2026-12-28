import SwiftUI

struct ProgressMark: View {
    @Environment(\.progressDesign) private var design
    let macros: [MacroProgress]
    let workout: Bool
    let face: Bool
    var large = false
    var previewShape: ProgressShape?

    static func sample(shape: ProgressShape? = nil, large: Bool = false) -> Self {
        let macros = [78.0, 56, 36].map { MacroProgress(name: "", grams: $0, target: 100) }
        return Self(macros: macros, workout: true, face: true, large: large, previewShape: shape)
    }

    var body: some View {
        let shape = previewShape ?? design.shape
        let width: CGFloat = shape.wide ? (large ? 312 : 236) : 160
        Canvas { context, size in
            context.scaleBy(x: size.width / width, y: size.height / 160)
            for side: CGFloat in [-1, 1] {
                let color = side < 0 ? design.face : design.workout
                let done = side < 0 ? face : workout
                let weight: CGFloat = shape == .tiles && !macros.isEmpty ? 28 : (large ? 5 : 11)
                context.stroke(outline(shape, width, side), with: .color(color.opacity(done ? 1 : 0.18)),
                               style: StrokeStyle(lineWidth: weight, lineCap: .round, lineJoin: .round))
            }
            if shape == .radar && !macros.isEmpty {
                drawRadar(in: &context)
            } else {
                for i in macros.indices {
                    drawTrack(shape, width, i, in: context)
                }
            }
        }
        .aspectRatio(width / 160, contentMode: .fit)
        .accessibilityHidden(!large)
    }

    private func outline(_ shape: ProgressShape, _ width: CGFloat, _ side: CGFloat) -> Path {
        let gap: CGFloat = large ? 6 : 8
        let x = width / 2 + side * gap
        let edge = 80 + side * 74
        var path = Path()
        switch shape {
        case .pills, .dots, .dials:
            let center = CGPoint(x: side < 0 ? 80 : width - 80, y: 80)
            path.move(to: CGPoint(x: x, y: 6))
            path.addArc(center: center, radius: 74, startAngle: .degrees(-90), endAngle: .degrees(90), clockwise: side < 0)
            path.addLine(to: CGPoint(x: x, y: 154))
        case .circles, .petals, .split:
            let angle = asin(gap / 74) * side
            path.addArc(center: CGPoint(x: 80, y: 80), radius: 74, startAngle: .radians(-.pi / 2 + angle),
                        endAngle: .radians(.pi / 2 - angle), clockwise: side < 0)
        case .cube:
            path.addLines([CGPoint(x: x, y: 10), CGPoint(x: 80 + side * 64, y: 43),
                           CGPoint(x: 80 + side * 64, y: 117), CGPoint(x: x, y: 150)])
        case .tiles where !macros.isEmpty:
            let center: CGFloat = side < 0 ? 97 : 132
            path.addLines([CGPoint(x: center, y: 97), CGPoint(x: center, y: 132)])
        default:
            let corner = 80 + side * 42
            path.addLines([CGPoint(x: x, y: 6), CGPoint(x: corner, y: 6)])
            path.addQuadCurve(to: CGPoint(x: edge, y: 38), control: CGPoint(x: edge, y: 6))
            path.addLine(to: CGPoint(x: edge, y: 122))
            path.addQuadCurve(to: CGPoint(x: corner, y: 154), control: CGPoint(x: edge, y: 154))
            path.addLine(to: CGPoint(x: x, y: 154))
        }
        return path
    }

    private func drawTrack(_ shape: ProgressShape, _ width: CGFloat, _ index: Int, in source: GraphicsContext) {
        var context = source
        let i = CGFloat(index), value = CGFloat(macros[index].fraction), color = design[index]
        func track(_ path: Path, weight: CGFloat) {
            context.stroke(path, with: .color(color.opacity(0.15)), lineWidth: weight)
            if value > 0 {
                context.stroke(path.trimmedPath(from: 0, to: value), with: .color(color), lineWidth: weight)
            }
        }
        func filled(_ area: Path) {
            context.fill(area, with: .color(color.opacity(0.16)))
            let bounds = area.boundingRect
            context.clip(to: Path(CGRect(x: bounds.minX, y: bounds.maxY - value * bounds.height,
                                        width: bounds.width, height: value * bounds.height)))
            context.fill(area, with: .color(color))
        }
        switch shape {
        case .pills, .circles:
            let radius = large ? 61 - i * 15 : 57 - i * 18
            var path = Path()
            path.move(to: CGPoint(x: width / 2, y: 80 - radius))
            path.addArc(center: CGPoint(x: width - 80, y: 80), radius: radius,
                        startAngle: .degrees(-90), endAngle: .degrees(90), clockwise: false)
            path.addArc(center: CGPoint(x: 80, y: 80), radius: radius,
                        startAngle: .degrees(90), endAngle: .degrees(270), clockwise: false)
            path.closeSubpath()
            track(path, weight: large ? 10 : 13)
        case .dots, .dials:
            let step = (width - 58) / 3, x = width / 2 + (i - 1) * step
            if shape == .dots {
                let r = step * 0.45
                filled(Path(ellipseIn: CGRect(x: x - r, y: 80 - r, width: 2 * r, height: 2 * r)))
            } else {
                var path = Path()
                path.addRelativeArc(center: CGPoint(x: x, y: 80), radius: step * 0.35,
                                    startAngle: .degrees(-90), delta: .degrees(360))
                track(path, weight: step * 0.18)
            }
        case .cube:
            let faces = [
                CGAffineTransform(a: 0.866, b: 0.5, c: -0.866, d: 0.5, tx: 80, ty: 23),
                CGAffineTransform(a: 0.866, b: 0.5, c: 0, d: 1, tx: 31, ty: 53.5),
                CGAffineTransform(a: 0.866, b: -0.5, c: 0, d: 1, tx: 82, ty: 80.5)
            ]
            context.concatenate(faces[index])
            filled(Path(roundedRect: CGRect(x: 0, y: 0, width: 54, height: 54), cornerRadius: 3.5))
        case .petals:
            context.translateBy(x: 80, y: 88)
            context.rotate(by: .degrees(i * 120))
            var petal = Path()
            petal.move(to: CGPoint(x: 0, y: -4))
            petal.addCurve(to: CGPoint(x: -26, y: -38), control1: CGPoint(x: -10, y: -4), control2: CGPoint(x: -26, y: -24))
            petal.addCurve(to: CGPoint(x: 0, y: -62), control1: CGPoint(x: -26, y: -52), control2: CGPoint(x: -15, y: -62))
            petal.addCurve(to: CGPoint(x: 26, y: -38), control1: CGPoint(x: 15, y: -62), control2: CGPoint(x: 26, y: -52))
            petal.addCurve(to: CGPoint(x: 0, y: -4), control1: CGPoint(x: 26, y: -24), control2: CGPoint(x: 10, y: -4))
            filled(petal)
        case .tiles:
            filled(Path(roundedRect: CGRect(x: index == 1 ? 83 : 14, y: index == 2 ? 83 : 14,
                                            width: 63, height: 63), cornerRadius: 16))
        case .split:
            context.translateBy(x: 80, y: 80)
            context.rotate(by: .degrees(i * 120))
            context.translateBy(x: 2, y: -1)
            func wedge(_ fraction: CGFloat) -> Path {
                var p = Path()
                p.move(to: .zero)
                p.addRelativeArc(center: .zero, radius: 58, startAngle: .degrees(-90), delta: .degrees(120 * fraction))
                p.closeSubpath()
                return p
            }
            context.fill(wedge(1), with: .color(color.opacity(0.16)))
            if value > 0 { context.fill(wedge(value), with: .color(color)) }
        case .columns:
            filled(Path(roundedRect: CGRect(x: 26 + 38 * i, y: 25, width: 32, height: 110), cornerRadius: 11))
        case .ticks, .stripes:
            let count = shape == .ticks ? 5 : 1
            let step = 116 / CGFloat(count)
            for j in 0..<count {
                let bounds = CGRect(x: 24 + step * CGFloat(j), y: 31 + 35 * i, width: step - 4, height: 28)
                let radius: CGFloat = count == 1 ? 14 : 4
                context.fill(Path(roundedRect: bounds, cornerRadius: radius), with: .color(color.opacity(0.16)))
                var part = bounds
                part.size.width *= min(1, max(0, CGFloat(count) * value - CGFloat(j)))
                context.fill(Path(roundedRect: part, cornerRadius: radius), with: .color(color))
            }
        case .radar: break
        }
    }

    private func drawRadar(in context: inout GraphicsContext) {
        let center = CGPoint(x: 80, y: 96)
        let outer = [CGPoint(x: 80, y: 31), CGPoint(x: 135, y: 129), CGPoint(x: 25, y: 129)]
        func polygon(_ points: [CGPoint], _ fill: Color, _ stroke: Color, _ weight: CGFloat) {
            var path = Path()
            path.addLines(points)
            path.closeSubpath()
            context.fill(path, with: .color(fill))
            context.stroke(path, with: .color(stroke), style: StrokeStyle(lineWidth: weight, lineJoin: .round))
        }
        polygon(outer, .white.opacity(0.075), .white.opacity(0.24), 2.6)
        let actual = outer.enumerated().map { i, point in
            var axis = Path()
            axis.addLines([center, point])
            context.stroke(axis, with: .color(design[i].opacity(0.45)), lineWidth: 2)
            let level = CGFloat(macros[i].fraction)
            return CGPoint(x: center.x + (point.x - center.x) * level, y: center.y + (point.y - center.y) * level)
        }
        polygon(actual, design[0].opacity(0.37), design[0], 4)
        for (i, point) in actual.enumerated() {
            let dot = CGRect(x: point.x - 6, y: point.y - 6, width: 12, height: 12)
            context.fill(Path(ellipseIn: dot), with: .color(design[i]))
        }
    }
}
