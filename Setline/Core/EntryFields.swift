import Foundation

struct MealFields: Equatable {
    var name: String
    var calories: String
    var protein: String
    var carbs: String
    var fat: String
    var estimated: Bool

    init(_ meal: Meal? = nil) {
        name = meal?.name ?? ""
        calories = meal?.calories.number ?? ""
        protein = meal?.protein.number ?? ""
        carbs = meal?.carbs.number ?? ""
        fat = meal?.fat.number ?? ""
        estimated = meal?.estimated ?? false
    }

    var value: Meal? {
        guard let name = name.nonempty, name.utf16.count <= 120,
              let calories = calories.decimal, calories <= 100000,
              let protein = protein.isEmpty ? 0 : protein.decimal, protein <= 10000,
              let carbs = carbs.isEmpty ? 0 : carbs.decimal, carbs <= 10000,
              let fat = fat.isEmpty ? 0 : fat.decimal, fat <= 10000 else { return nil }
        return Meal(name: name, calories: calories, protein: protein, carbs: carbs, fat: fat, estimated: estimated)
    }
}

struct GoalFields {
    var workouts: String
    var weight: String
    var calories: String
    var protein: String
    var carbs: String
    var fat: String
    private(set) var unit: MassUnit
    let initial: Goals

    init(_ goals: Goals, unit: MassUnit) {
        workouts = goals.weeklyWorkouts.map(String.init) ?? ""
        weight = goals.targetWeightKg.map(unit.text) ?? ""
        calories = goals.calories?.number ?? ""
        protein = goals.protein?.number ?? ""
        carbs = goals.carbs?.number ?? ""
        fat = goals.fat?.number ?? ""
        initial = goals
        self.unit = unit
    }

    mutating func changeUnit(_ newUnit: MassUnit) {
        if let targetKg { weight = newUnit.text(targetKg) }
        unit = newUnit
    }

    private var targetKg: Double? {
        let kg = initial.targetWeightKg
        return kg.map(unit.text) == weight ? kg : weight.decimal.map(unit.kilograms)
    }

    var trainingValid: Bool {
        (workouts.isEmpty || (1...21).contains(Int(workouts) ?? 0)) &&
        (weight.isEmpty || targetKg.map { $0 > 0 && $0 <= 5000 } == true)
    }

    var value: Goals? {
        guard trainingValid,
              calories.isEmpty || ((calories.decimal ?? 0) > 0 && (calories.decimal ?? 0) <= 100000),
              [protein, carbs, fat].allSatisfy({ $0.isEmpty || (($0.decimal ?? 0) > 0 && ($0.decimal ?? 0) <= 10000) })
        else { return nil }
        return Goals(weeklyWorkouts: Int(workouts), targetWeightKg: targetKg, calories: calories.decimal,
                     protein: protein.decimal, carbs: carbs.decimal, fat: fat.decimal)
    }
}

struct SetupDraft {
    var current = ""
    var targets: GoalFields

    init(unit: MassUnit, goals: Goals) {
        targets = GoalFields(goals, unit: unit)
    }

    var unit: MassUnit { targets.unit }

    mutating func changeUnit(_ newUnit: MassUnit) {
        if let number = current.decimal { current = newUnit.text(unit.kilograms(number)) }
        targets.changeUnit(newUnit)
    }

    var trainingValid: Bool {
        if !targets.trainingValid { return false }
        if current.isEmpty { return true }
        guard let kg = current.decimal.map(unit.kilograms) else { return false }
        return kg > 0 && kg <= 5000
    }

    var valid: Bool { trainingValid && targets.value != nil }

    var entries: [Entry] {
        var changes = [Entry]()
        if let kg = current.decimal.map(unit.kilograms) { changes.append(Entry(.weight(WeighIn(kg: kg)))) }
        if let goals = targets.value, goals != targets.initial { changes.append(Entry(.goals(goals))) }
        return changes
    }
}
