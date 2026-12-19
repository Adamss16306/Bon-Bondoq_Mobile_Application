import { withAccess } from "../navigation/withAccess";
import React from "react";
import { Collections } from "../screens/CollectionScreens";
import { useShopping } from "../navigation/useShopping";
function Screen() {
  return <Collections kind="favorites" {...useShopping()} />;
}

export default withAccess(Screen);
