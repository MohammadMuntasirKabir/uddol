"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { ArrowLeftIcon, MapPinIcon } from "@/components/icons";
import { primaryButtonClass } from "@/components/ui/styles";
import { formatDateShort, formatMoney, pluralize } from "@/lib/format";

import { NotConnectedStamp, SampleStamp } from "./stamps";
import { guestsLabel } from "./stay-query";
import type { StayDetail, StayDetailContext } from "./types";

function SectionHeading({
  eyebrow,
  title,
  id,
}: {
  eyebrow: string;
  title: string;
  id: string;
}) {
  return (
    <div>
      <p className="eyebrow text-ink-mute">{eyebrow}</p>
      <h2 id={id} className="mt-1 font-display text-[clamp(1.7rem,3vw,2.2rem)] leading-tight">
        {title}
      </h2>
    </div>
  );
}

export function StayDetailView({
  hotel,
  context,
  backHref,
}: {
  hotel: StayDetail;
  context: StayDetailContext;
  backHref: string;
}) {
  const uid = useId();
  const noticeId = `${uid}-booking-notice`;
  const [selectedRoomId, setSelectedRoomId] = useState(hotel.rooms[0]?.id ?? "");

  const sample = hotel.sampleData !== false;
  const selectedRoom = hotel.rooms.find((room) => room.id === selectedRoomId) ?? null;
  const nights = context.nights;
  const estimate =
    selectedRoom && nights ? selectedRoom.price.amount * nights : null;
  const tooSmallForGuests =
    selectedRoom !== null &&
    context.guests !== null &&
    context.guests > selectedRoom.maxGuests;
  const backLabel = context.checkIn && context.checkOut ? "Back to results" : "Back to stays";

  return (
    <>
      <header className="border-b border-line bg-paper-soft">
        <div className="wrap py-8 md:py-12">
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-ink-soft underline decoration-marigold-deep decoration-2 underline-offset-4 transition hover:text-clay"
          >
            <ArrowLeftIcon className="h-4 w-4" /> {backLabel}
          </Link>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <p className="eyebrow text-clay">
              Stay · {hotel.city}, {hotel.country}
            </p>
            {sample && <SampleStamp />}
          </div>

          <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.4rem,5.4vw,4rem)] leading-[1.02] tracking-[-0.015em]">
            {hotel.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13.5px] text-ink-soft">
            {typeof hotel.rating === "number" && Number.isFinite(hotel.rating) && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3 py-1">
                <span aria-hidden="true" className="text-marigold-deep">
                  ★
                </span>
                <span className="font-bold text-ink">{hotel.rating.toFixed(1)}</span>
                <span>guest rating</span>
                {typeof hotel.reviewCount === "number" && hotel.reviewCount > 0 && (
                  <span>· {hotel.reviewCount} reviews</span>
                )}
              </span>
            )}
            {hotel.address && (
              <span className="inline-flex items-start gap-1.5">
                <MapPinIcon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" />
                <span>{hotel.address}</span>
              </span>
            )}
          </div>

          <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
            {sample
              ? "Sample inventory for preview — room rates and policies are illustrative, and hotel booking is not connected yet."
              : "Hotel booking is not connected yet."}
          </p>
        </div>
      </header>

      <section className="wrap grid gap-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-10">
          <section aria-labelledby="stay-about-heading">
            <SectionHeading eyebrow="The place" title="About this stay" id="stay-about-heading" />
            <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed text-ink-soft">
              {hotel.description}
            </p>
          </section>

          {hotel.amenities.length > 0 && (
            <section aria-labelledby="stay-amenities-heading">
              <SectionHeading eyebrow="Amenities" title="What's here" id="stay-amenities-heading" />
              <ul className="mt-4 flex flex-wrap gap-2.5">
                {hotel.amenities.map((amenity) => (
                  <li
                    key={amenity}
                    className="rounded-full border border-line bg-paper-soft px-3.5 py-1.5 text-[12.5px] font-semibold text-ink-soft"
                  >
                    {amenity}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="stay-rooms-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionHeading
                eyebrow="Rooms & rates"
                title="Choose a room"
                id="stay-rooms-heading"
              />
              <p className="text-[12.5px] font-medium text-ink-soft">
                Per night, {sample ? "sample rates" : "rates"}
              </p>
            </div>

            {hotel.rooms.length === 0 ? (
              <p
                role="status"
                className="mt-5 rounded-2xl border border-dashed border-line-strong bg-paper-soft p-6 text-[14px] text-ink-soft"
              >
                No room types are listed for this sample stay.
              </p>
            ) : (
              <fieldset className="mt-5">
                <legend className="sr-only">Room selection</legend>
                <div className="space-y-4">
                  {hotel.rooms.map((room) => {
                    const selected = room.id === selectedRoomId;
                    return (
                      <label
                        key={room.id}
                        className={`block cursor-pointer rounded-2xl border bg-paper-soft p-5 transition md:p-6 ${
                          selected
                            ? "border-ink shadow-[4px_4px_0_0_var(--color-ink)]"
                            : "border-line hover:border-ink/45"
                        }`}
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
                          <input
                            type="radio"
                            name="stay-room"
                            value={room.id}
                            checked={selected}
                            onChange={() => setSelectedRoomId(room.id)}
                            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-marigold-deep)]"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                              <div className="min-w-0">
                                <h3 className="font-display text-[24px] leading-tight tracking-[-0.005em]">
                                  {room.name}
                                </h3>
                                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
                                  {room.description}
                                </p>
                              </div>
                              <div className="sm:shrink-0 sm:text-right">
                                <p className="font-display text-[26px] leading-none tracking-[-0.01em]">
                                  {formatMoney(room.price.amount, room.price.currency)}
                                </p>
                                <p className="mt-1 text-[11.5px] font-medium text-ink-soft">
                                  per night{sample ? " · sample" : ""}
                                </p>
                              </div>
                            </div>

                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                              <span className="text-[12px] font-semibold text-ink-soft">
                                Sleeps up to {room.maxGuests}
                              </span>
                              {room.breakfastIncluded ? (
                                <span className="inline-flex items-center rounded-full border border-moss/40 bg-moss-soft px-2.5 py-1 text-[11px] font-bold text-moss">
                                  Breakfast included
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-line-strong px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                                  Room only
                                </span>
                              )}
                              {room.refundable ? (
                                <span className="inline-flex items-center rounded-full border border-moss/40 bg-moss-soft px-2.5 py-1 text-[11px] font-bold text-moss">
                                  Refundable
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-clay/40 bg-clay/5 px-2.5 py-1 text-[11px] font-bold text-clay">
                                  Non-refundable
                                </span>
                              )}
                              {selected && (
                                <span className="eyebrow text-clay" aria-hidden="true">
                                  Selected
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {selectedRoom && tooSmallForGuests && context.guests !== null && (
              <p
                role="status"
                className="mt-4 rounded-xl border border-clay/30 bg-clay/5 p-3.5 text-[13px] font-medium text-clay"
              >
                {selectedRoom.name} sleeps up to {selectedRoom.maxGuests}. Your search was for{" "}
                {guestsLabel(context.guests)} — choose a larger room or search again with fewer
                guests.
              </p>
            )}
          </section>

          <section aria-labelledby="stay-policies-heading">
            <SectionHeading eyebrow="Policies" title="Before you arrive" id="stay-policies-heading" />
            <dl className="mt-4 divide-y divide-line rounded-2xl border border-line bg-paper-soft">
              <div className="grid gap-1 p-4 sm:grid-cols-[160px_1fr] sm:gap-4 md:p-5">
                <dt className="eyebrow self-center text-ink-mute">Check-in</dt>
                <dd className="text-[14px] font-semibold text-ink">{hotel.policies.checkIn}</dd>
              </div>
              <div className="grid gap-1 p-4 sm:grid-cols-[160px_1fr] sm:gap-4 md:p-5">
                <dt className="eyebrow self-center text-ink-mute">Check-out</dt>
                <dd className="text-[14px] font-semibold text-ink">{hotel.policies.checkOut}</dd>
              </div>
              <div className="grid gap-1 p-4 sm:grid-cols-[160px_1fr] sm:gap-4 md:p-5">
                <dt className="eyebrow self-center text-ink-mute">Cancellation</dt>
                <dd className="text-[14px] leading-relaxed text-ink-soft">
                  {hotel.policies.cancellation}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <aside
          aria-labelledby="stay-summary-heading"
          className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)] md:p-6 lg:sticky lg:top-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="stay-summary-heading" className="eyebrow text-ink-mute">
              Your stay
            </h2>
            <NotConnectedStamp />
          </div>

          {(context.checkIn || context.guests !== null) && (
            <dl className="mt-4 space-y-2 text-[13.5px]">
              {context.checkIn && context.checkOut && (
                <>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-ink-soft">Check-in</dt>
                    <dd className="font-semibold text-ink">{formatDateShort(context.checkIn)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-ink-soft">Check-out</dt>
                    <dd className="font-semibold text-ink">{formatDateShort(context.checkOut)}</dd>
                  </div>
                  {nights !== null && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-soft">Nights</dt>
                      <dd className="font-semibold text-ink">{nights}</dd>
                    </div>
                  )}
                </>
              )}
              {context.guests !== null && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-ink-soft">Guests</dt>
                  <dd className="font-semibold text-ink">{guestsLabel(context.guests)}</dd>
                </div>
              )}
            </dl>
          )}

          <div className="dashed-rule my-4" />

          {selectedRoom ? (
            <>
              <p className="eyebrow text-ink-mute">Selected room</p>
              <p className="mt-1 font-display text-[22px] leading-snug">{selectedRoom.name}</p>
              <p className="mt-2.5 font-display text-[30px] leading-none tracking-[-0.01em]">
                {formatMoney(selectedRoom.price.amount, selectedRoom.price.currency)}
                <span className="ml-1.5 font-sans text-[12px] font-medium tracking-normal text-ink-soft">
                  / night
                </span>
              </p>
              {estimate !== null && nights !== null ? (
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">
                  {nights} {pluralize(nights, "night")} ×{" "}
                  {formatMoney(selectedRoom.price.amount, selectedRoom.price.currency)} ={" "}
                  <span className="font-bold text-ink">
                    {formatMoney(estimate, selectedRoom.price.currency)}
                  </span>
                  . Estimated room total, before taxes or fees.
                </p>
              ) : (
                <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                  Dates not set — showing the nightly {sample ? "sample " : ""}rate only.
                </p>
              )}
            </>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-ink-soft">
              No room is selected. Choose a room from the list to see its sample rate.
            </p>
          )}

          <div
            id={noticeId}
            role="note"
            className="mt-5 rounded-xl border border-clay/40 bg-clay/5 p-4"
          >
            <p className="text-[13px] font-extrabold text-clay">
              Hotel booking is not connected yet — sample inventory.
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              These rooms and rates are illustrative. No reservation, payment or confirmation can
              be made here.
            </p>
          </div>

          <button
            type="button"
            disabled
            aria-describedby={noticeId}
            className={`${primaryButtonClass} mt-4 w-full`}
          >
            Booking not connected
          </button>

          <Link
            href={backHref}
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[12.5px] font-semibold text-ink underline decoration-marigold-deep decoration-2 underline-offset-4 hover:text-clay"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" /> Search other stays
          </Link>
        </aside>
      </section>
    </>
  );
}
