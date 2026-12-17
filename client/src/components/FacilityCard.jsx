export default function FacilityCard({ place, rank, selected, onSelect, cardRef }) {
  return (
    <div ref={cardRef} onClick={onSelect} className={`nearby-card ${selected ? "nearby-card-selected" : ""}`}>
      <div className="nearby-card-head">
        <div>
          <div className="nearby-badges">
            <span className="nearby-rank">#{rank}</span>
            <span className="nearby-category">{place.category}</span>
            {place.sentimentScore != null && (
              <span className="nearby-score">
                감성 {place.sentimentScore.toFixed(2)}점 · {place.sentimentLabel}
              </span>
            )}
          </div>
          <h4 className="nearby-name">{place.name}</h4>
        </div>
        <span className="nearby-distance">{place.distanceText}</span>
      </div>

      <p className="nearby-address">{place.address}</p>
      <p className="nearby-hours">🕒 {place.hours}</p>

      {place.reviews.length > 0 && (
        <div className="nearby-reviews">
          <div className="nearby-reviews-title">후기 감성분석 ({place.reviews.length}건)</div>
          {place.reviews.map((review, i) => (
            <p key={i} className="nearby-review">• [{review.score}점] {review.text}</p>
          ))}
        </div>
      )}

      <div className="nearby-card-foot">
        <div className="nearby-tags">
          {place.tags.map((tag, i) => (
            <span key={i} className="nearby-tag">#{tag}</span>
          ))}
        </div>
        {place.link && (
          <a href={place.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="nearby-link">
            상세보기
          </a>
        )}
      </div>
    </div>
  );
}
