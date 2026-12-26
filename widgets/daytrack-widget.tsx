import { Column, Row, Text } from "@expo/ui/jetpack-compose";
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
    <Column>
      <Row>
        <Text>DAYTRACK</Text>
        <Text>{props.date}</Text>
      </Row>
      <Text>Today</Text>
      <Text>{props.done} of {props.total} habits</Text>
      <Text>Water · {props.water} glasses</Text>
    </Column>
  );
};

export default createWidget("DaytrackWidget", DaytrackWidget, {
  done: 0,
  total: 0,
  water: 0,
  date: "Today",
});
