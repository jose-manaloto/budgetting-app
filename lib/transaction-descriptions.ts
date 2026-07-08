export type TransactionDescriptionPresetGroup = {
  label: string;
  options: string[];
};

export const descriptionCustomSuffix = "{Custom}";

function customOptionForGroup(label: string) {
  return `${label} - ${descriptionCustomSuffix}`;
}

export const transactionDescriptionPresetGroups: TransactionDescriptionPresetGroup[] = [
  {
    label: "Groceries",
    options: [
      "Groceries - Woolworths",
      "Groceries - PakNSave",
      "Groceries - Wang",
      "Groceries - HMart",
      customOptionForGroup("Groceries")
    ]
  },
  {
    label: "Bill",
    options: ["Bill - Mercury", "Bill - Watercare", customOptionForGroup("Bill")]
  },
  {
    label: "Misc",
    options: ["Misc - Food", "Misc - Milk Tea", customOptionForGroup("Misc")]
  }
];

export const transactionDescriptionStandalonePresets: string[] = [];

export const transactionDescriptionPresets = [
  ...transactionDescriptionPresetGroups.flatMap((group) => group.options),
  ...transactionDescriptionStandalonePresets
];

export function isTransactionDescriptionPreset(value: string) {
  return transactionDescriptionPresets.includes(value);
}

export function isCustomDescriptionOption(value: string) {
  return value.endsWith(` - ${descriptionCustomSuffix}`);
}

export function customDescriptionPrefix(value: string) {
  return value.replace(` - ${descriptionCustomSuffix}`, " - ");
}
