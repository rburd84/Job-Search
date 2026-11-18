from enum import StrEnum


class UserRole(StrEnum):
    SEEKER = "seeker"
    ADVISOR = "advisor"


class ApplicationStage(StrEnum):
    WISHLIST = "Wishlist"
    APPLIED = "Applied"
    INTERVIEWING = "Interviewing"
    OFFER = "Offer"
    REJECTED = "Rejected"



ALLOWED_STAGE_TRANSITIONS: dict[str, set[str]] = {
    ApplicationStage.WISHLIST: {ApplicationStage.APPLIED, ApplicationStage.REJECTED},
    ApplicationStage.APPLIED: {ApplicationStage.INTERVIEWING, ApplicationStage.REJECTED, ApplicationStage.WISHLIST},
    ApplicationStage.INTERVIEWING: {ApplicationStage.OFFER, ApplicationStage.REJECTED, ApplicationStage.APPLIED},
    ApplicationStage.OFFER: {ApplicationStage.REJECTED},
    ApplicationStage.REJECTED: {ApplicationStage.WISHLIST, ApplicationStage.APPLIED},
}