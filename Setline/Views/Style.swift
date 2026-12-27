import SwiftUI

extension Color {
    static let canvas = Color(red: 0.043, green: 0.043, blue: 0.057)
    static let panel = Color(red: 0.139, green: 0.139, blue: 0.163)
    static let raised = Color(red: 0.19, green: 0.19, blue: 0.218)
    static let muted = Color(red: 0.66, green: 0.66, blue: 0.705)
    static let line = Color.white.opacity(0.09)
    static let lime = Color(red: 0.807, green: 0.98, blue: 0.447)
}

extension View {
    func card(radius: CGFloat = 26, color: Color = .panel) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        return background(color, in: shape)
            .overlay(shape.strokeBorder(Color.line, lineWidth: 0.85))
            .contentShape(shape)
    }

    func formBackground() -> some View {
        scrollContentBackground(.hidden).background(Color.canvas)
    }

    func pageTitle(_ title: String) -> some View {
        #if os(iOS)
        navigationTitle(title).navigationBarTitleDisplayMode(.inline)
        #else
        navigationTitle(title)
        #endif
    }

    func numberPad(decimal: Bool = true) -> some View {
        #if os(iOS)
        keyboardType(decimal ? .decimalPad : .numberPad)
        #else
        self
        #endif
    }
}

struct RoundIcon: View {
    let system: String
    var active = false

    var body: some View {
        Image(systemName: system)
            .font(.system(size: 19, weight: .medium))
            .foregroundStyle(active ? .black : .white)
            .frame(width: 44, height: 44)
            .background(active ? Color.lime : .raised, in: Circle())
    }
}

struct ScreenHeader<Actions: View>: View {
    let title: String
    @ViewBuilder var actions: Actions

    var body: some View {
        HStack(spacing: 12) {
            Text(title)
                .font(.largeTitle.bold()).tracking(-1.2)
                .lineLimit(1).minimumScaleFactor(0.65)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            actions
        }
        .padding(.top, 12)
        .padding(.bottom, 8)
    }
}

struct MainAction: View {
    let title: String
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title).font(.headline)
                .foregroundStyle(.black)
                .frame(maxWidth: .infinity, minHeight: 54)
                .background(Color.lime, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct SectionTitle: View {
    let title: String
    var body: some View {
        Text(title).font(.title2.bold()).tracking(-0.6)
            .frame(maxWidth: .infinity, alignment: .leading).accessibilityAddTraits(.isHeader)
    }
}

struct Hint: View {
    let text: String
    var body: some View {
        Text(text).font(.subheadline).foregroundStyle(Color.muted)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct MetricRing: View {
    let value: Int
    let target: Int?
    var size: CGFloat = 62

    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.13), lineWidth: 3.5)
            if let target, target > 0 {
                Circle().trim(from: 0, to: min(1, Double(value) / Double(target)))
                    .stroke(Color.lime, style: StrokeStyle(lineWidth: 3.5, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            Text(value.formatted()).font(.system(size: size * 0.37, weight: .semibold, design: .rounded))
                .minimumScaleFactor(0.6).lineLimit(1)
        }
        .frame(width: size, height: size)
    }
}

struct Chevron: View {
    var body: some View {
        Image(systemName: "chevron.right").font(.footnote.bold()).foregroundStyle(Color.muted)
            .accessibilityHidden(true)
    }
}

struct DayControl: View {
    @Binding var day: Date
    @State private var showDate = false

    var body: some View {
        HStack {
            stepButton(-1).disabled(Calendar.current.isDate(day, inSameDayAs: Date.logRange.lowerBound))
            Spacer()
            Button { showDate.toggle() } label: {
                HStack(spacing: 6) {
                    Text(label).font(.headline)
                    Image(systemName: "chevron.down").font(.caption.bold()).foregroundStyle(Color.muted)
                }
            }
            .popover(isPresented: $showDate) {
                DatePicker("Day", selection: $day, in: Date.logRange, displayedComponents: .date)
                    .datePickerStyle(.graphical)
                    .padding().frame(width: 340).tint(.lime)
                    .onChange(of: day) { showDate = false }
            }
            Spacer()
            stepButton(1).disabled(Calendar.current.isDateInToday(day))
        }
    }

    private var label: String {
        if Calendar.current.isDateInToday(day) { return "Today" }
        if Calendar.current.isDateInYesterday(day) { return "Yesterday" }
        return day.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated))
    }

    private func stepButton(_ value: Int) -> some View {
        Button {
            day = Calendar.current.date(byAdding: .day, value: value, to: day) ?? day
        } label: {
            Image(systemName: value == 1 ? "chevron.right" : "chevron.left")
                .font(.subheadline.bold()).frame(width: 44, height: 44).contentShape(Circle())
        }.accessibilityLabel(value == 1 ? "Next day" : "Previous day")
    }
}

extension Int {
    func counted(_ noun: String) -> String {
        "\(self) " + noun + (self == 1 ? "" : "s")
    }

    var clockText: String {
        let seconds = Swift.max(0, self)
        if seconds >= 3600 { return String(format: "%d:%02d:%02d", seconds / 3600, seconds % 3600 / 60, seconds % 60) }
        return String(format: "%d:%02d", seconds / 60, seconds % 60)
    }
}

extension View {
    func keyboardDone() -> some View {
        #if os(iOS)
        toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("Done") {
                    UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
                }
            }
        }
        #else
        self
        #endif
    }
}
