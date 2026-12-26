export const searchable = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase();

// Search both UI languages, the authoring vocabulary and hidden synonyms.
export const commandMatcher = (query: string) => {
  const words = searchable(query).split(/\s+/).filter(Boolean);
  return (...captions: string[]) => {
    const haystack = searchable(captions.join(" "));
    return words.length > 0 && words.every((word) => haystack.includes(word));
  };
};
