import { withAccess } from "../navigation/withAccess";
import React from "react";
import { router } from "expo-router";
import { CheckoutScreen } from "../screens/CheckoutScreen";
function Screen() {
  return <CheckoutScreen browse={() => router.navigate("/catalog")} />;
}

export default withAccess(Screen);
