// The site reads the menu from src/data unless it is built with VITE_DATA_SOURCE=api.
// Outside Vite (the Node unit tests) there is no import.meta.env, and the API services are used as they are.
export const isStatic = !!import.meta.env && import.meta.env.VITE_DATA_SOURCE !== 'api';
