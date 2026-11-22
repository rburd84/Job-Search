import re

from app.domain.entities import OptimizationArtifact


class OptimizationEngine: """Performs deterministic text analysis, ATS keyword matching, and bullet recommendations."""


COMMON\_STOPWORDS: set[str] = {"a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any",
                               "are", "aren't", "as", "at", "be", "because", "been", "before", "being", "below",
                               "between", "both", "but", "by", "can't", "cannot", "could", "couldn't", "did", "didn't",
                               "do", "does", "doesn't", "doing", "don't", "down", "during", "each", "few", "for",
                               "from", "further", "had", "hadn't", "has", "hasn't", "have", "haven't", "having", "he",
                               "he'd", "he'll", "he's", "her", "here", "here's", "hers", "herself", "him", "himself",
                               "his", "how", "how's", "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is",
                               "isn't", "it", "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my",
                               "myself", "no", "nor", "not", "of", "off", "on", "once", "only", "or", "other", "ought",
                               "our", "ours", "ourselves", "out", "over", "own", "same", "shan't", "she", "she'd",
                               "she'll", "she's", "should", "shouldn't", "so", "some", "such", "than", "that", "that's",
                               "the", "their", "theirs", "them", "themselves", "then", "there", "there's", "these",
                               "they", "they'd", "they'll", "they're", "they've", "this", "those", "through", "to",
                               "too", "under", "until", "up", "very", "was", "wasn't", "we", "we'd", "we'll", "we're",
                               "we've", "were", "weren't", "what", "what's", "when", "when's", "where", "where's",
                               "which", "while", "who", "who's", "whom", "why", "why's", "with", "won't", "would",
                               "wouldn't", "you", "you'd", "you'll", "you're", "you've", "your", "yours", "yourself",
                               "yourselves", "will", "shall", "experience", "work", "years", "role", "team", "skills",
                               "ability", "responsibilities", "requirements", "candidate", "position", }
BUZZWORDS: set[str] = {"rockstar", "ninja", "guru", "wizard", "synergy", "paradigm", "disruptor", "thought leader",
                       "hard worker", "go-getter", "self-starter", "dynamic", "passionate",
                       "detail-oriented", } @ classmethod


def tokenize(cls, text: str) - & gt; set[str]: words = re.findall(r"\\b[a-zA-Z][a-zA-Z0-9\_\\-\\.+#]{1,30}\\b",
                                                                  text.lower())


return {w for w in words if w not in cls.COMMON\_STOPWORDS and len(w) & gt;
2}

def analyze(self, application\


    _id: UUID, resume\_id: UUID, job\_description: str, resume\_text: str, job\_title: str = "", company\_name: str = "", ) - & gt;
tuple[float, OptimizationArtifact]: """Calculates match score and generates tailored optimization artifacts."""
job\_tokens = self.tokenize(job\_description) resume\_tokens = self.tokenize(
    resume\_text) matched\_tokens = job\_tokens & amp;
resume\_tokens
missing\_tokens = sorted(
    job\_tokens - resume\_tokens)  # ATS Match Score formula: (matched / required) \* 100 score = round((len(matched\_tokens) / max(1, len(job\_tokens))) \* 100, 2) # Flag any buzzwords found in resume found\_buzzwords = [bw for bw in self.BUZZWORDS if bw in resume\_text.lower()] # Generate targeted bullet recommendations based on missing keywords tailored\_bullets = [ f"Demonstrated proficiency in {kw} by designing and deploying scalable features that increased workflow reliability." for kw in missing\_tokens[:5] ] # Generate cover letter draft cover\_letter = ( f"Dear Hiring Team at {company\_name or 'the team'},\\n\\n" f"I am writing to express my strong enthusiasm for the {job\_title or 'open'} position. " f"With proven experience across {', '.join(sorted(list(matched\_tokens))[:4]) or 'core software engineering practices'}, " f"I am eager to contribute to your engineering objectives.\\n\\n" f"Sincerely,\\nCandidate" ) artifact = OptimizationArtifact( application\_id=application\_id, resume\_id=resume\_id, missing\_keywords=missing\_tokens[:15], buzzword\_flags=found\_buzzwords, tailored\_bullets=tailored\_bullets, cover\_letter\_draft=cover\_letter, ) return score, artifact
