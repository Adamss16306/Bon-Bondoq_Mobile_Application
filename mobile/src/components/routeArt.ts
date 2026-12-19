// All shapes are static. No customer data is interpolated into marker HTML.
const badge = (drawing: string, color: string) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="38" height="46" viewBox="0 0 38 46"><path d="M19 44C14 37 2 30 2 19a17 17 0 1 1 34 0c0 11-12 18-17 25Z" fill="' +
  color +
  '" stroke="white" stroke-width="2"/><g stroke="white" stroke-width="2" stroke-linejoin="round" fill="none">' +
  drawing +
  "</g></svg>";
export const storePin = badge(
  '<path d="M10 16h14v5a7 6 0 0 1-14 0Zm14 1h2a3 3 0 0 1-2 6M14 13v-3m5 3v-3"/>',
  "#171631",
);
export const homePin = badge(
  '<path d="M9 19l10-9 10 9m-3-2v10h-5v-6h-4v6h-5V17"/>',
  "#267564",
);
export const flightIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 52 52"><g fill="#15152e" stroke="#fff" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><circle cx="40" cy="12" r="10"/><circle cx="12" cy="40" r="10"/><circle cx="40" cy="40" r="10"/></g><path stroke="#F3CC81" stroke-width="4" stroke-linecap="round" d="M12 12L40 40M40 12L12 40"/><path d="M26 9l10 15-3 14H19l-3-14Z" fill="#15152e" stroke="white" stroke-width="2"/><path d="M26 16l5 9-5-2-5 2Z" fill="#F3CC81"/><rect x="22" y="28" width="8" height="6" rx="1" fill="#F3CC81"/></svg>';
export const courierIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="24" fill="#171631" stroke="#fff" stroke-width="3"/><g stroke="#F3CC81" stroke-width="2.4" stroke-linejoin="round"><path d="M10 32V16h19v16H10Zm19-11h7l6 7v4H29Z" fill="#F3CC81"/><circle cx="17" cy="33" r="3.6" fill="#171631"/><circle cx="35" cy="33" r="3.6" fill="#171631"/></g><path d="M31 23h4l4 5h-8Zm-16-2h7v3a3.5 3.5 0 0 1-7 0Z" fill="#171631"/></svg>';
export const trail = "#1F695D",
  ahead = "#615978";
