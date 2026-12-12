"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  DEALER_REQUESTS,
  MULTI_UNIT_REQUESTS,
  VEHICLE_REQUESTS,
  dealerCategory,
  dealerRequestSchema,
  type DealerRequestData,
  type DealerRequestInput,
} from "@/lib/validations/dealer";
import { PROVINCES } from "@/lib/provinces";
import FormField from "@/components/forms/FormField";
import FormTextarea from "@/components/forms/FormTextarea";
import FormSelect from "@/components/forms/FormSelect";
import SuccessState from "@/components/forms/SuccessState";
import PhotoUploader, { type PhotoState } from "@/components/forms/PhotoUploader";
import { FormSection, MileageField, SubmitRow } from "@/components/forms/FormParts";
import { useInquirySubmit } from "@/components/forms/useInquirySubmit";
import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

export default function DealerRequestForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const f = t.dealerForm;
  const s = t.sellForm;
  const [photos, setPhotos] = useState<PhotoState>({ uploadId: null, busy: false, failed: 0, count: 0 });
  const onPhotos = useCallback((state: PhotoState) => setPhotos(state), []);
  const { reference, error, setError, submit, markStarted } = useInquirySubmit({
    endpoint: "/api/dealer-request",
    form: "dealer",
    fallbackError: t.forms.somethingWentWrong,
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DealerRequestInput, unknown, DealerRequestData>({
    resolver: zodResolver(dealerRequestSchema),
    mode: "onTouched",
    defaultValues: { mileageUnit: "km" },
  });

  const request = watch("request");
  const showVehicle = request ? VEHICLE_REQUESTS.has(request) : false;
  const showUnits = request ? MULTI_UNIT_REQUESTS.has(request) : false;
  const provinceOptions = PROVINCES.map((p) => ({ value: p.value, label: p[locale] }));

  const onSubmit = async (data: DealerRequestData) => {
    if (photos.busy) return setError(t.photos.wait);
    if (photos.failed) return setError(t.photos.failedSome);
    await submit({ ...data, uploadId: photos.uploadId ?? "" }, { category: dealerCategory(data.request), photos: photos.count });
  };

  if (reference) {
    return <SuccessState reference={reference} title={f.successTitle} message={f.successMessage} locale={locale} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} onFocusCapture={markStarted} noValidate className="space-y-14">
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" {...register("hpField")} className="hidden" />

      <FormSection title={f.requestSection}>
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          <FormSelect
            label={f.request}
            placeholder={f.requestPlaceholder}
            options={DEALER_REQUESTS.map((r) => ({ value: r, label: f.requests[r] }))}
            registration={register("request")}
            error={errors.request?.message}
          />
          {showUnits && (
            <FormField label={f.unitCount} optional={s.optional} inputMode="numeric" maxLength={4} registration={register("unitCount")} error={errors.unitCount?.message} />
          )}
        </div>

        {showVehicle && (
          <div className="fade-up mt-8 grid gap-x-10 gap-y-7 border-l-2 border-edgeline-red pl-5 sm:grid-cols-2 sm:pl-7">
            <p className="ui-label sm:col-span-2">{f.vehicleSection}</p>
            <FormField label={s.year} optional={s.optional} inputMode="numeric" maxLength={4} registration={register("year")} error={errors.year?.message} />
            <FormField label={s.make} optional={s.optional} autoComplete="off" registration={register("make")} error={errors.make?.message} />
            <FormField label={s.model} optional={s.optional} autoComplete="off" registration={register("model")} error={errors.model?.message} />
            <FormField label={s.trim} optional={s.optional} registration={register("trim")} error={errors.trim?.message} />
            <MileageField
              label={s.mileage}
              optional={s.optional}
              placeholder={s.mileagePlaceholder}
              unitLabel={s.unit}
              units={{ km: s.km, mi: s.mi }}
              mileage={register("mileage")}
              unit={register("mileageUnit")}
              error={errors.mileage?.message}
            />
            <FormField label={s.vin} optional={s.optional} maxLength={17} autoComplete="off" registration={register("vin")} error={errors.vin?.message} />
          </div>
        )}

        <div className="mt-8">
          <FormTextarea label={f.details} optional={s.optional} placeholder={f.detailsPlaceholder} registration={register("details")} error={errors.details?.message} />
        </div>
      </FormSection>

      <FormSection title={f.dealershipSection}>
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          <FormField label={f.dealershipName} autoComplete="organization" registration={register("dealershipName")} error={errors.dealershipName?.message} />
          <FormField label={f.name} autoComplete="name" registration={register("name")} error={errors.name?.message} />
          <FormField label={f.position} optional={s.optional} placeholder={f.positionPlaceholder} autoComplete="organization-title" registration={register("position")} error={errors.position?.message} />
          <FormField label={f.email} type="email" autoComplete="email" inputMode="email" registration={register("email")} error={errors.email?.message} />
          <FormField label={f.phone} type="tel" autoComplete="tel" inputMode="tel" registration={register("phone")} error={errors.phone?.message} />
          <FormField label={f.location} optional={s.optional} autoComplete="address-level2" registration={register("location")} error={errors.location?.message} />
          <FormSelect
            label={f.province}
            placeholder={s.provincePlaceholder}
            options={provinceOptions}
            autoComplete="address-level1"
            registration={register("province")}
            error={errors.province?.message}
          />
        </div>
      </FormSection>

      <FormSection title={s.photosSection}>
        <PhotoUploader labels={t.photos} onChange={onPhotos} />
      </FormSection>

      <SubmitRow
        error={error}
        busy={isSubmitting}
        label={f.submit}
        busyLabel={s.submitting}
        note={
          <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
            {s.privacyLink}
          </Link>
        }
      />
    </form>
  );
}
