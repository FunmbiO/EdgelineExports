"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CIRCUMSTANCES,
  CONDITIONS,
  CONTACT_METHODS,
  sellCategory,
  sellRequestSchema,
  type SellRequest,
  type SellRequestInput,
} from "@/lib/validations/sell";
import { PROVINCES } from "@/lib/provinces";
import FormField from "@/components/forms/FormField";
import FormTextarea from "@/components/forms/FormTextarea";
import FormSelect from "@/components/forms/FormSelect";
import SuccessState from "@/components/forms/SuccessState";
import PhotoUploader, { type PhotoState } from "@/components/forms/PhotoUploader";
import ChoiceGroup from "@/components/forms/ChoiceGroup";
import { FormSection, MileageField, SubmitRow } from "@/components/forms/FormParts";
import { useInquirySubmit } from "@/components/forms/useInquirySubmit";
import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

export default function SellYourCarForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const f = t.sellForm;
  const [photos, setPhotos] = useState<PhotoState>({ uploadId: null, busy: false, failed: 0, count: 0 });
  const onPhotos = useCallback((state: PhotoState) => setPhotos(state), []);
  const { reference, error, setError, submit, markStarted } = useInquirySubmit({
    endpoint: "/api/sell-request",
    form: "sell",
    fallbackError: t.forms.somethingWentWrong,
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SellRequestInput, unknown, SellRequest>({
    resolver: zodResolver(sellRequestSchema),
    mode: "onTouched",
    defaultValues: { mileageUnit: "km", preferredContact: "email" },
  });

  const circumstance = watch("circumstance");
  const preferredContact = watch("preferredContact");
  const provinceOptions = PROVINCES.map((p) => ({ value: p.value, label: p[locale] }));

  const onSubmit = async (data: SellRequest) => {
    if (photos.busy) return setError(t.photos.wait);
    if (photos.failed) return setError(t.photos.failedSome);
    await submit({ ...data, uploadId: photos.uploadId ?? "" }, { category: sellCategory(data.circumstance), photos: photos.count });
  };

  if (reference) {
    return <SuccessState reference={reference} title={f.successTitle} message={f.successMessage} locale={locale} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} onFocusCapture={markStarted} noValidate className="space-y-14">
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" {...register("hpField")} className="hidden" />

      <FormSection title={f.vehicleSection}>
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          <FormField label={f.year} placeholder="2019" inputMode="numeric" maxLength={4} registration={register("year")} error={errors.year?.message} />
          <FormField label={f.make} placeholder="Honda" autoComplete="off" registration={register("make")} error={errors.make?.message} />
          <FormField label={f.model} placeholder="CR-V" autoComplete="off" registration={register("model")} error={errors.model?.message} />
          <FormField label={f.trim} optional={f.optional} placeholder={f.trimPlaceholder} registration={register("trim")} error={errors.trim?.message} />
          <MileageField
            label={f.mileage}
            optional={f.optional}
            placeholder={f.mileagePlaceholder}
            unitLabel={f.unit}
            units={{ km: f.km, mi: f.mi }}
            mileage={register("mileage")}
            unit={register("mileageUnit")}
            error={errors.mileage?.message}
          />
          <FormSelect
            label={f.condition}
            optional={f.optional}
            placeholder={f.conditionPlaceholder}
            options={CONDITIONS.map((c) => ({ value: c, label: f.conditions[c] }))}
            registration={register("condition")}
            error={errors.condition?.message}
          />
          <FormField label={f.location} optional={f.optional} autoComplete="address-level2" registration={register("location")} error={errors.location?.message} />
          <FormSelect
            label={f.province}
            placeholder={f.provincePlaceholder}
            options={provinceOptions}
            autoComplete="address-level1"
            registration={register("province")}
            error={errors.province?.message}
          />
          <div className="sm:col-span-2">
            <FormField label={f.vin} optional={f.optional} hint={f.vinHint} maxLength={17} autoComplete="off" registration={register("vin")} error={errors.vin?.message} />
          </div>
        </div>
      </FormSection>

      <FormSection title={f.situationSection}>
        <ChoiceGroup
          legend={f.situation}
          name="circumstance"
          options={CIRCUMSTANCES.map((c) => ({ value: c, label: f.situations[c] }))}
          registration={register("circumstance")}
          error={errors.circumstance?.message}
        />

        {circumstance === "dealer_offer" && (
          <div className="fade-up mt-8 grid gap-x-10 gap-y-7 border-l-2 border-edgeline-red pl-5 sm:grid-cols-2 sm:pl-7">
            <FormField label={f.offerAmount} optional={f.optional} placeholder={f.offerPlaceholder} inputMode="decimal" registration={register("offerAmount")} error={errors.offerAmount?.message} />
            <FormField label={f.dealershipName} optional={f.optional} registration={register("dealershipName")} error={errors.dealershipName?.message} />
            <FormSelect
              label={f.dealershipProvince}
              optional={f.optional}
              placeholder={f.provincePlaceholder}
              options={provinceOptions}
              registration={register("dealershipProvince")}
              error={errors.dealershipProvince?.message}
            />
            <div className="sm:col-span-2">
              <FormTextarea label={f.dealDetails} optional={f.optional} rows={3} placeholder={f.dealDetailsPlaceholder} registration={register("dealDetails")} error={errors.dealDetails?.message} />
            </div>
          </div>
        )}

        <div className="mt-8">
          <FormTextarea label={f.notes} optional={f.optional} placeholder={f.notesPlaceholder} registration={register("notes")} error={errors.notes?.message} />
        </div>
      </FormSection>

      <FormSection title={f.photosSection}>
        <PhotoUploader labels={t.photos} onChange={onPhotos} />
      </FormSection>

      <FormSection title={f.contactSection}>
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          <FormField label={f.name} autoComplete="name" registration={register("name")} error={errors.name?.message} />
          <FormField label={f.email} type="email" autoComplete="email" inputMode="email" registration={register("email")} error={errors.email?.message} />
          <FormField
            label={f.phone}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            optional={preferredContact === "email" ? f.optional : undefined}
            registration={register("phone")}
            error={errors.phone?.message}
          />
          <div className="sm:col-span-2">
          <ChoiceGroup
            legend={f.preferredContact}
            name="preferredContact"
            inline
            options={CONTACT_METHODS.map((m) => ({ value: m, label: f.contactMethods[m] }))}
            registration={register("preferredContact")}
            error={errors.preferredContact?.message}
          />
          </div>
        </div>
      </FormSection>

      <SubmitRow
        error={error}
        busy={isSubmitting}
        label={f.submit}
        busyLabel={f.submitting}
        note={
          <>
            {f.privacyNote}{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
              {f.privacyLink}
            </Link>
          </>
        }
      />
    </form>
  );
}
