import { StyleSheet, View } from "react-native";
import { chooseHealthOption, HEALTH_DETAIL_LIMIT, wantsDetail, type HealthQuestion } from "../../lib/healthScreening";
import type { HealthScreening } from "../../lib/types";
import { KnitChoices, KnitField } from "./KnitParts";

/** The answers to one health question. Setup and the health answers page both use it. */
export function HealthQuestionField({ question, screening, onChange }: { question: HealthQuestion; screening: HealthScreening; onChange: (next: HealthScreening) => void }) {
  return (
    <View>
      <KnitChoices
        choices={question.options.map(option => ({ value: option.code, label: option.label }))}
        selected={screening.answers[question.id] ?? []}
        multiple={question.multiple}
        onPress={code => onChange(chooseHealthOption(question, screening, code))}
      />
      {question.detail && wantsDetail(question, screening) ? (
        <View style={styles.detail}>
          <KnitField
            label={question.detail.label}
            value={screening.details[question.id] ?? ""}
            onChangeText={text => onChange({ ...screening, details: { ...screening.details, [question.id]: text } })}
            maxLength={HEALTH_DETAIL_LIMIT}
            multiline
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ detail: { marginTop: 14 } });
