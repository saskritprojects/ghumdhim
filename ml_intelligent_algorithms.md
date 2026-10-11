# ML / Intelligent Algorithms

This section describes the recommendation logic used in the travel planner and how it can be extended using classic ML techniques (scikit-learn) rather than only rule-based scoring.

## 4. Smart Destination Recommendation (Python, scikit-learn / weighted scoring)

### Goal
Given a tourist’s preferences (budget, trip length, month/season, interests, and travel style), recommend the most suitable destination(s).

### Data signals (from your existing app)
From `Destination`:
- `category` and `tags` (e.g., nature, cultural, trekking-adventure mapping)
- `popularFor` (text tags linked to interests)
- `estimatedDailyBudget`
- `rating` / `reviewCount`
- `bestMonths` (seasonality)
- `isPopular` / `isFeatured`

Your current implementation for destination ranking is a weighted heuristic in:
- `server/src/services/planning/scoreDestinations.js`

### Weighted scoring approach (rule-based baseline)
A typical scoring function can be:

`score = w_interest * interest_match + w_budget * budget_compat + w_season * season_fit + w_quality * quality_score + w_popularity * popularity_bonus`

Where each term is normalized to a comparable range (e.g., 0–1, then mapped to 0–100).

Your baseline already follows this structure (interest match, budget ratio, month fit, travel style hints, rating/popularity bonuses).

### Turning it into ML (scikit-learn)
To incorporate ML while keeping interpretability, you can train a **weighted linear model** (e.g., `Ridge` regression) on engineered features:

1. **Text similarity feature**  
   Convert destination text fields into vectors using TF-IDF:
   - destination: `category + tags + popularFor`
   - user: `interests`
   
   Compute cosine similarity as `interest_text_similarity`.

2. **Budget feature**  
   Use budget compatibility:
   - compute `trip_cost_est = estimatedDailyBudget * days * styleFactor`
   - represent as ratio `budget / trip_cost_est` (or inverse distance)

3. **Season feature**
   - binary (month in `bestMonths`)
   - optionally a distance-to-peak score if you model monthly importance

4. **Quality/popularity feature**
   - normalize rating and log-reviewCount:
     `quality = rating_norm + log1p(reviewCount) * review_weight`

Then fit:
- `y = rating` (or “like”/“booked” derived labels if you have interaction data)
- `X = [interest_text_similarity, budget_compat, season_fit, quality, popularity]`
- model = `Ridge()` (or `LinearRegression()`).

This produces learned weights that can replace manual weights, while still allowing explanation (“model used higher weight on budget fit and interest similarity”).

### Why this fits an FYP/thesis
- Interpretability: coefficients map to feature importance.
- Practical: no deep learning required, works with limited datasets.
- Extendable: you can later add interaction labels (wishlist/bookings/reviews).

---

## 5. Hotel Recommendation (scoring / ML)

### Goal
Recommend hotels that match the trip destination and user constraints (budget, preferred amenities/property type, and quality).

### Data signals (from your existing app)
From `Hotel`:
- `destination`, `pricePerNight`, `stars`
- `rating`, `reviewCount`
- `amenities` (array of strings)
- `propertyType`, `verified`, `isFeatured`, `isPopular` (if available)
- `latitude` / `longitude` (optional distance-to-destination features)

### Weighted scoring approach
For each candidate hotel, compute:

`score = w_quality * quality + w_price * price_compat + w_stars * star_boost + w_amenities * amenity_fit + w_popularity * popularity_bonus`

Example feature definitions:
- `quality = rating_norm + log1p(reviewCount) * c`
- `price_compat` can use the ratio between `budget/day` and `pricePerNight`
- `amenity_fit = (#user_requested_amenities ∩ hotel.amenities) / (#user_requested_amenities)`

### ML extension (scikit-learn)
If you have training labels:
- derive `y` from user signals: reviews (rating), bookings accepted, wishlist add, etc.

Then build features:
- numeric: `rating`, `pricePerNight`, `stars`, `reviewCount`
- text/sets:
  - represent `amenities` with TF-IDF (treat amenities as tokens)
  - represent `propertyType` and `destination` with categorical hashing or one-hot

Train:
- `Ridge` / `ElasticNet` for linear & interpretable ranking

If you do not have labels yet, you can still use ML to learn weights from hotel quality (pseudo-label):
- `y = rating` and use engineered features (keeps it “ML” but may be less personalized).

---

## 6. Guide Recommendation (scoring / ML)

### Goal
Recommend guides matching user interests (specialization), language preferences, and trip constraints.

### Data signals
From `Guide`:
- `specialization` (enum)
- `languages` (array)
- `experienceYears`
- `dailyRate`
- `rating`, `reviewCount`
- `verified` / `isTopRated`

### Weighted scoring approach
Typical scoring terms:
- specialization match: user interest → guide specialization mapping
- language match: overlap with preferred languages
- price compatibility: `budget/day` vs `dailyRate`
- quality: rating + reviewCount
- experience bonus (softly)

`score = w_spec * specialization_fit + w_lang * language_fit + w_price * price_compat + w_quality * quality + w_exp * experience_bonus`

### ML extension (scikit-learn)
Create a feature vector:
- `spec_fit` (binary or similarity via mapping)
- `language_fit` (Jaccard overlap)
- `price_compat`
- `quality` features (rating and log(reviewCount))

Train a `LogisticRegression` or `Ridge` model if you have interaction labels:
- e.g., “booked guide” / “reviewed guide” / “highest review rating”

This gives a model that learns which combination matters most for users.

---

## 7. Activity Recommendation (scoring / ML)

### Goal
Recommend activities that fit the tourist’s interests, destination, preferred difficulty/duration window, and budget.

### Data signals
From `Activity`:
- `destination`, `category` (activity type taxonomy)
- `difficulty`, `durationHours`
- `price`, `rating`, `reviewCount`
- `isPopular`, `verified`
- `latitude` / `longitude` (optional)

### Weighted scoring approach
`score = w_category * category_fit + w_difficulty * difficulty_fit + w_duration * duration_fit + w_price * price_compat + w_quality * quality + w_pop * popularity_bonus`

Example feature definitions:
- `category_fit`: overlap between user interests and activity category (with a mapping table)
- `difficulty_fit`: exact match or distance-to-preference bucket
- `duration_fit`: short/half/full buckets similar to your filtering logic
- `price_compat`: ratio or penalty if above budget

### ML extension (scikit-learn)
Features:
- categorical/text:
  - `category`, `difficulty` as one-hot or TF-IDF tokens
- numeric:
  - `durationHours`, `price`, `rating`, `reviewCount`, `isPopular`

If you have labels:
- `y = review rating` or “clicked/booked” for implicit feedback

Train:
- `RandomForestRegressor` for non-linear patterns (optional)
- or keep it linear (`Ridge`) for explanation-friendly results.

---

## Summary
For this project, a practical ML approach is:
- keep interpretable feature engineering (interest match, budget fit, seasonality)
- learn feature weights using scikit-learn linear models
- optionally add TF-IDF similarity to model semantic/textual overlap

