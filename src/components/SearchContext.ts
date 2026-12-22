import { createContext, useContext } from "react";

// Opens the search menu from anywhere, with something already typed or empty.
export const SearchContext = createContext<(query?: string) => void>(() => undefined);
export const useOpenSearch = () => useContext(SearchContext);
