interface LabelWithConflicts {
  id: number
  nom: string
  conflictsWith: number[]
}

export interface LabelConflict {
  labelA: string
  labelB: string
}

export function getActiveConflicts(
  selectedLabels: number[],
  labels: LabelWithConflicts[],
): LabelConflict[] {
  const conflicts: LabelConflict[] = []
  for (const idA of selectedLabels) {
    const labelA = labels.find(l => l.id === idA)
    if (!labelA) continue
    for (const idB of labelA.conflictsWith) {
      if (
        selectedLabels.includes(idB) &&
        !conflicts.find(c => c.labelA === labelA.nom || c.labelB === labelA.nom)
      ) {
        const labelB = labels.find(l => l.id === idB)
        if (labelB) conflicts.push({ labelA: labelA.nom, labelB: labelB.nom })
      }
    }
  }
  return conflicts
}
