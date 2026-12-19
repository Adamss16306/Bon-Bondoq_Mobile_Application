import { withAccess } from "../navigation/withAccess";
import React from "react";
import { router } from "expo-router";
import { HistoryScreen } from "../screens/HistoryScreen";
function Screen() {
  return <HistoryScreen browse={() => router.navigate("/catalog")} />;
}

export default withAccess(Screen);
