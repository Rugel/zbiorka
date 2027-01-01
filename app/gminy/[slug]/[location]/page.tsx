import { notFound, redirect } from 'next/navigation';
import { getMunicipality, slugifyLocation } from '../../../lib/municipalities';
import { getMunicipalityLocations } from '../../../lib/municipalityLocations';

type PageProps = { params: Promise<{ slug: string; location: string }> };

export default async function LegacyLocationPage({ params }: PageProps) {
  const { slug, location: locationSlug } = await params;
  const municipality = getMunicipality(slug);
  if (!municipality) notFound();

  const locations = await getMunicipalityLocations(slug);
  const locationExists = locations.some((location) => slugifyLocation(location) === locationSlug);
  if (!locationExists) notFound();

  redirect(`/gminy/${slug}`);
}
