# Slug permanence and retired slugs

A printed QR code encodes `/m/<slug>` forever, so reusing a deleted venue's slug would let an old QR resolve to a different restaurant. We therefore lock the slug after first publish and record every deleted venue's slug in `retired_slug`, which availability checks reject and the public menu treats as unknown. This is deliberate: a broken QR is safer than a misleading one.
