import { Card, Column, Row, Text } from "@expo/ui/jetpack-compose";
import { fillMaxWidth, padding } from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

type DaytrackWidgetProps = {
  done: number;
  total: number;
  water: number;
  date: string;
};

const DaytrackWidget = (props: DaytrackWidgetProps) => {
  "widget";
  return (
    <Card
      colors={{ containerColor: "#EEF5FF", contentColor: "#1C1C1E" }}
      border={{ width: 1, color: "#FFFFFF" }}
      elevation={3}
      modifiers={[fillMaxWidth()]}
    >
      <Column
        verticalArrangement={{ spacedBy: 4 }}
        modifiers={[fillMaxWidth(), padding(16, 12, 16, 12)]}
      >
        <Row
          horizontalArrangement="spaceBetween"
          verticalAlignment="center"
          modifiers={[fillMaxWidth()]}
        >
          <Text color="#0A84FF" style={{ fontSize: 11, fontWeight: "700", letterSpacing: 1.2 }}>
            DAYTRACK
          </Text>
          <Text color="#6E6E73" style={{ fontSize: 11 }} maxLines={1} overflow="ellipsis">
            {props.date}
          </Text>
        </Row>
        <Text color="#1C1C1E" style={{ fontSize: 20, fontWeight: "700" }}>
          Today
        </Text>
        <Row horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
          <Text color="#1C1C1E" style={{ fontSize: 13, fontWeight: "600" }}>
            {props.done} of {props.total} habits
          </Text>
          <Text color="#0A84FF" style={{ fontSize: 13, fontWeight: "700" }}>
            {props.total > 0 ? `${Math.round((props.done / props.total) * 100)}%` : "—"}
          </Text>
        </Row>
        <Text color="#6E6E73" style={{ fontSize: 12 }}>
          Water · {props.water} glasses
        </Text>
      </Column>
    </Card>
  );
};

export default createWidget("DaytrackWidget", DaytrackWidget, {
  done: 0,
  total: 0,
  water: 0,
  date: "Today",
});
