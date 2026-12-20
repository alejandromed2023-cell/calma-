import SwiftUI
import FamilyControls
import ManagedSettings

@main
struct CalmaApp: App {
    var body: some Scene {
        WindowGroup { Dashboard().preferredColorScheme(.dark) }
    }
}

private let jade = Color(red: 0.53, green: 0.96, blue: 0.81)

struct Dashboard: View {
    @StateObject private var focus = Focus()
    @Environment(\.scenePhase) private var phase
    @State private var picking = false
    @State private var exitAt: Date?
    @State private var minutes = 25
    @State private var requesting = false
    private var count: Int { focus.selection.applicationTokens.count }

    var body: some View {
        ZStack {
            Color(red: 0.035, green: 0.055, blue: 0.09).ignoresSafeArea()
            RadialGradient(colors: [jade.opacity(0.17), .clear], center: .topLeading,
                           startRadius: 0, endRadius: 470).ignoresSafeArea()
            ScrollView {
                VStack(spacing: 22) {
                    HStack {
                        Label("Calma", systemImage: "water.waves").font(.title2.bold())
                        Spacer()
                        Image(systemName: focus.authorized ? "checkmark.shield" : "shield.slash")
                            .foregroundStyle(jade)
                            .accessibilityLabel(focus.authorized ? "Permiso activo" : "Falta permiso")
                    }
                    Text(focus.session == nil ? "¿Cuánto tiempo\nquieres para ti?" : "Estás en modo\nenfoque")
                        .font(.system(.largeTitle, design: .rounded, weight: .semibold))
                        .multilineTextAlignment(.center)
                    if let s = focus.session {
                        TimelineView(.periodic(from: .now, by: 1)) { tick in
                            let left = max(0, Int(ceil(s.end.timeIntervalSince(tick.date))))
                            VStack(spacing: 18) {
                                dial(String(format: "%02d:%02d", left / 60, left % 60),
                                     "Hasta las " + s.end.formatted(date: .omitted, time: .shortened),
                                     Double(left) / Double(s.minutes * 60))
                                if let exitAt {
                                    let wait = max(0, Int(ceil(exitAt.timeIntervalSince(tick.date))))
                                    VStack(spacing: 18) {
                                        Button("Seguir en enfoque") { self.exitAt = nil }.primary()
                                        Button(wait > 0 ? "Respira · \(wait) s" : "Finalizar ahora", role: .destructive) {
                                            focus.stop()
                                        }.disabled(wait > 0)
                                    }
                                } else {
                                    Button("Terminar antes") { exitAt = Date().addingTimeInterval(10) }
                                        .padding()
                                }
                            }
                        }
                    } else {
                        dial("\(minutes)", "MINUTOS", Double(minutes) / 180)
                        HStack {
                            ForEach([15,25,45,90], id: \.self) { value in
                                Button("\(value)") { minutes = value }
                                    .frame(maxWidth: .infinity, minHeight: 44)
                                    .background(minutes == value ? jade : .white.opacity(0.08), in: Capsule())
                                    .foregroundStyle(minutes == value ? Color.black : Color.white)
                                    .accessibilityLabel("\(value) minutos")
                            }
                        }
                        Slider(value: Binding(get: { Double(minutes) }, set: { minutes = Int($0) }),
                               in: 15...180, step: 5).accessibilityLabel("Duración en minutos")
                        if focus.authorized {
                            Button { picking = true } label: {
                                HStack {
                                    Image(systemName: "square.grid.2x2")
                                    Text(count == 0 ? "Elegir aplicaciones" : "Aplicaciones · \(count)")
                                    Spacer()
                                    Image(systemName: "chevron.right")
                                }.padding().background(.thinMaterial, in: RoundedRectangle(cornerRadius: 20))
                            }.foregroundStyle(.white)
                            Button("Iniciar enfoque") { focus.start(minutes) }
                                .primary().disabled(count == 0).opacity(count == 0 ? 0.45 : 1)
                        } else {
                            Button("Permitir Tiempo de uso") {
                                requesting = true
                                Task { await focus.request(); requesting = false }
                            }.primary().disabled(requesting)
                        }
                    }
                    Text("Se bloquean las apps completas que elijas individualmente, incluidos sus mensajes. Las categorías y webs quedan fuera.")
                        .font(.footnote).foregroundStyle(.secondary)
                    week
                }.frame(maxWidth: 520).padding(22).frame(maxWidth: .infinity)
            }
        }
        .tint(jade)
        .familyActivityPicker(isPresented: $picking, selection: $focus.selection)
        .onChange(of: phase) { _, value in
            if value == .active { focus.refresh() } else { exitAt = nil }
        }
        .task(id: focus.session?.id) {
            exitAt = nil
            guard let s = focus.session else { return }
            while s.end > Date() {
                do { try await Task.sleep(for: .seconds(1)) } catch { return }
            }
            if focus.session?.id == s.id { focus.refresh() }
        }
        .alert("Calma", isPresented: Binding(get: { focus.error != nil },
                                             set: { if !$0 { focus.error = nil } })) {
            Button("Entendido") { focus.error = nil }
        } message: { Text(focus.error ?? "") }
    }

    private func dial(_ value: String, _ detail: String, _ fraction: Double) -> some View {
        ZStack {
            Circle().fill(jade.opacity(0.045))
            Circle().stroke(.white.opacity(0.09), lineWidth: 9)
            Circle().trim(from: 0, to: CGFloat(min(1, fraction)))
                .stroke(AngularGradient(colors: [jade,.cyan,.indigo,jade], center: .center),
                        style: StrokeStyle(lineWidth: 9, lineCap: .round))
                .rotationEffect(.degrees(-90)).shadow(color: jade.opacity(0.5), radius: 12)
            VStack {
                Text(value).font(.system(size: 54, weight: .medium, design: .rounded))
                    .monospacedDigit().minimumScaleFactor(0.5).lineLimit(1)
                Text(detail).font(.caption.bold()).tracking(1).foregroundStyle(jade)
            }.padding(16)
        }.aspectRatio(1, contentMode: .fit).frame(maxWidth: 230).padding(8)
    }

    private var week: some View {
        let calendar = Calendar.current
        let days = (-6...0).compactMap { calendar.date(byAdding: .day, value: $0, to: Date()) }
        let totals = days.map { day in
            focus.history.filter { calendar.isDate($0.end, inSameDayAs: day) }
                .reduce(0) { $0 + $1.minutes }
        }
        return VStack(alignment: .leading, spacing: 16) {
            Text("Últimos 7 días · \(totals.reduce(0,+)) min").font(.headline)
            HStack(alignment: .bottom) {
                ForEach(days.indices, id: \.self) { i in
                    VStack {
                        Capsule().fill(totals[i] == 0 ? Color.white.opacity(0.14) : jade)
                            .frame(width: 14, height: 4 + 56 * CGFloat(totals[i]) / CGFloat(max(1, totals.max() ?? 1)))
                        Text(days[i].formatted(.dateTime.weekday(.narrow))).font(.caption)
                    }.frame(maxWidth: .infinity).accessibilityElement(children: .ignore)
                        .accessibilityLabel("\(days[i].formatted(date: .abbreviated, time: .omitted)), \(totals[i]) minutos")
                }
            }
            Text("Solo sesiones completas · Guardado en este iPhone").font(.caption).foregroundStyle(.secondary)
        }.padding(20).background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 24))
    }
}

private extension View {
    func primary() -> some View {
        self.buttonStyle(.borderedProminent).controlSize(.large).buttonBorderShape(.capsule)
            .foregroundStyle(.black).font(.headline)
    }
}
