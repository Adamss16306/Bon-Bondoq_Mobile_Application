import { withAccess } from "../navigation/withAccess";
import React from "react";
import { CatalogScreen } from "../screens/CatalogScreen";
import { useShopping } from "../navigation/useShopping";
import { useStore } from "../state/store";
function Screen() {
  const actions = useShopping();
  const { active } = useStore();
  return <CatalogScreen catalogOnly videoActive={active} {...actions} />;
}

export default withAccess(Screen);
