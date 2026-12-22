import re
import unicodedata

LEET_MAP = str.maketrans({
    "@": "a",
    "4": "a",
    "3": "e",
    "1": "i",
    "!": "i",
    "0": "o",
    "$": "s",
    "5": "s",
    "7": "t",
    "+": "t",
})

ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")
REPEATED_CHARS_RE = re.compile(r"(.)\1{2,}")
NON_WORD_SPACE_RE = re.compile(r"[^\w\s]")
MULTI_SPACE_RE = re.compile(r"\s+")


def normalize_hinglish_text(text: str) -> str:
    """
    Normalize Romanized Hinglish and English chat text for toxicity detection:
    - Unicode NFKC normalization
    - Remove zero-width obfuscation characters
    - Map common leetspeak substitutions (@->a, 1->i, 0->o, etc.)
    - Collapse 3+ repeated characters (e.g. 'chutiyyyya' -> 'chutiya')
    - Strip punctuation and normalize whitespace
    """
    if not text:
        return ""

    cleaned = unicodedata.normalize("NFKC", text)
    cleaned = ZERO_WIDTH_RE.sub("", cleaned)
    cleaned = cleaned.lower().translate(LEET_MAP)
    cleaned = REPEATED_CHARS_RE.sub(r"\1", cleaned)
    cleaned = NON_WORD_SPACE_RE.sub(" ", cleaned)
    cleaned = MULTI_SPACE_RE.sub(" ", cleaned).strip()
    return cleaned
