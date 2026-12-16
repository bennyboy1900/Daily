/** Counts in-app page views, so "back" can tell an in-site history from a direct visit. */
let views = 0;
export const markView = () => {
  views++;
};
export const canGoBack = () => views > 1;
