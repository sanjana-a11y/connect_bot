import type { ChoiceGroup } from "../lib/api";
import { ItemThumb } from "./ItemThumb";

interface ChoiceGroupsProps {
  choices: ChoiceGroup[];
  picks: Record<string, number | null>;
  onPick: (erpCode: string, optionIndex: number) => void;
}

/** One ERP code matched several active products — radio-select which one, mirrored from the approved mockup's "Pick the right item" pattern. */
export function ChoiceGroups({ choices, picks, onPick }: ChoiceGroupsProps) {
  if (choices.length === 0) return null;

  return (
    <div class="pm-choices">
      <div class="pm-choices-label">Pick the right item</div>
      {choices.map((choice) => (
        <div key={choice.erpCode} class="pm-choice-group">
          <div class="pm-choice-head">
            {choice.erpCode} matches {choice.options.length} items · qty {choice.quantity}
          </div>
          {choice.options.map((option, i) => (
            <label key={`${option.materialId}-${option.buyerRateContractId}-${i}`} class="pm-choice-option">
              <input
                type="radio"
                name={`choice-${choice.erpCode}`}
                checked={picks[choice.erpCode] === i}
                onChange={() => onPick(choice.erpCode, i)}
              />
              <ItemThumb image={option.image} erpCode={option.erpCode} />
              <span class="pm-choice-option-text">
                <span class="pm-item-name">{option.productName || option.erpCode}</span>
                <span class="pm-item-meta">₹{option.price.toFixed(2)} per unit</span>
              </span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
