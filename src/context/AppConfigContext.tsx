import React, { createContext, useContext, useState, ReactNode } from 'react';
import { BASE_MODELS } from '../data/models';
import {
  WALL_CLADDING_OPTIONS, INTERIOR_WALL_OPTIONS, GLAZING_OPTIONS, INTERIOR_DOOR_OPTIONS, BATHROOM_DOOR_OPTIONS, LIGHTING_OPTIONS, ELECTRICAL_OPTIONS,
  FLOORING_OPTIONS, ROOF_OPTIONS, CABINETRY_OPTIONS, MODULAR_ADDONS, FLOOR_PLAN_OPTIONS
} from '../data/options';
import {
  normalizeCurrency,
  DEFAULT_EXCHANGE_RATES,
  saveStoredExchangeRate,
  getStoredExchangeRates,
} from '../utils/currency';
import { syncOrdersCurrency } from '../utils/orderManager';
import {
  createDefaultLogisticsLineItems,
  getLogisticsLineItems,
  syncLogisticsFromLineItems,
} from '../utils/logisticsPricing';
import {
  createDefaultPaymentPlansConfig,
  mergePaymentPlansConfig,
} from '../utils/paymentPlans';

export const AppConfigContext = createContext<any>(null);

export const getActivePublicModelId = (models: any[], preferredId?: string): string => {
  const publicList = (models || []).filter((m: any) => m.isAvailable !== false && m.isActive !== false);
  if (preferredId) {
    const matched = publicList.find((m: any) => m.id === preferredId);
    if (matched) return matched.id;
  }
  return publicList[0]?.id || 'expandable-20ft';
};

export const AppConfigProvider = ({ children }: { children: ReactNode }) => {
  const [config, setConfig] = useState(() => {
    const defaults = {
      models: BASE_MODELS,
      defaultModelId: 'expandable-20ft',
      wallOptions: WALL_CLADDING_OPTIONS,
      interiorWallOptions: INTERIOR_WALL_OPTIONS,
      glazingOptions: GLAZING_OPTIONS,
      interiorDoorOptions: INTERIOR_DOOR_OPTIONS,
      bathroomDoorOptions: BATHROOM_DOOR_OPTIONS,
      lightingOptions: LIGHTING_OPTIONS,
      electricalOptions: ELECTRICAL_OPTIONS,
      flooringOptions: FLOORING_OPTIONS,
      roofOptions: ROOF_OPTIONS,
      cabinetryOptions: CABINETRY_OPTIONS,
      addons: MODULAR_ADDONS,
      floorPlanOptions: FLOOR_PLAN_OPTIONS,
      hiddenCategories: [] as string[],
      currency: 'USD',
      exchangeRates: { ...DEFAULT_EXCHANGE_RATES, ...getStoredExchangeRates() },
      markup: 0,
      branding: {
        brandName: '10Apples',
        headerText: 'Modular Living Solutions',
        tagline: 'Built on Steel. Designed for Life.',
        ctaText: 'Reserve Now',
        reservationFee: 250,
        primaryColor: '#000000',
        supportEmail: 'support@10apples.com',
      },
      viewerControls: {
        defaultModelId: 'expandable-20ft',
        defaultLighting: 'day', // 'day' | 'sunset' | 'night'
        defaultCutaway: false,
      },
      logistics: {
        freightCost: 4500,
        sitePrepCost: 5500,
        taxRate: 0,
        lineItems: createDefaultLogisticsLineItems({
          freightCost: 4500,
          sitePrepCost: 5500,
          taxRate: 0,
        }),
      },
      paymentPlans: createDefaultPaymentPlansConfig(),
    };

    const saved = localStorage.getItem('boxabl_app_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const cleanText = (str: string) =>
          str
            .replace(/^WANHAI\s+/i, '')
            .replace(/\bWANHAI[’']s\b/gi, 'our')
            .replace(/\bWANHAI\b/gi, '')
            .replace(/\s*[\(（][^\)）]*[\u4e00-\u9fa5]+[^\)）]*[\)）]/g, '')
            .replace(/[\u4e00-\u9fa5]/g, '')
            .trim();

        // Merge models: preserve user dashboard public/hidden status strictly
        const mergeModels = (parsedArr: any[], defaultArr: any[]) => {
          if (!parsedArr || !parsedArr.length) return defaultArr;
          
          const result: any[] = [];
          // First include all models from parsedArr (which contains exact isAvailable/isActive settings from dashboard)
          parsedArr.forEach((p: any) => {
            const defOpt = defaultArr.find((d: any) => d.id === p.id);
            const rawName = p.name || defOpt?.name || '';
            const cleanedName = cleanText(rawName);
            const rawDesc = p.description || defOpt?.description || '';
            const cleanedDesc = cleanText(rawDesc);

            const isMultiBedExpandable =
              p.id === 'expandable-20ft' || p.id === 'expandable-30ft' || p.id === 'expandable-40ft';
            const legacyTaglines = [
              'Dual-Wing Assisted Deployment · Instant Living Space',
              'Expanded 3-Bedroom Family Living with Central Great Room',
              'Four-Bedroom Grand Villa · Commercial Camp or Luxury Estate',
            ];
            const legacyDescs = [
              'Double your floor area in minutes. Heavy-duty Q235 galvanized steel chassis with dual fold-out wing assemblies.',
              'High-capacity expandable floorplan offering a spacious living/dining lounge flanked by up to three private bedrooms.',
              'The largest single-shipment modular home on the market. Over 800 sq ft of interior conditioned space with capacity for up to 4 bedrooms,',
            ];
            const nextTagline =
              isMultiBedExpandable && (!p.tagline || legacyTaglines.includes(p.tagline))
                ? defOpt?.tagline
                : p.tagline || defOpt?.tagline;
            const nextDescription =
              isMultiBedExpandable && legacyDescs.some((prefix) => cleanedDesc.startsWith(prefix))
                ? defOpt?.description
                : cleanedDesc || defOpt?.description;
            const nextFeatures =
              isMultiBedExpandable &&
              Array.isArray(p.includedFeatures) &&
              p.includedFeatures.some(
                (f: string) =>
                  f === 'Spacious 3-bedroom, 1-bath, and living room layout' ||
                  f === 'Multi-room customizable layout (up to 4 private bedrooms)'
              )
                ? defOpt?.includedFeatures
                : isMultiBedExpandable &&
                  p.id === 'expandable-20ft' &&
                  Array.isArray(p.includedFeatures) &&
                  !p.includedFeatures.some((f: string) => f.includes('1, 2, 3, or 4-bedroom'))
                ? defOpt?.includedFeatures
                : p.includedFeatures || defOpt?.includedFeatures;

            result.push({
              ...(defOpt || {}),
              ...p,
              name: cleanedName || defOpt?.name,
              tagline: nextTagline,
              description: nextDescription,
              includedFeatures: nextFeatures,
              // Strictly preserve user availability toggles from dashboard
              isAvailable: p.isAvailable !== undefined ? Boolean(p.isAvailable) : (defOpt?.isAvailable !== undefined ? Boolean(defOpt.isAvailable) : true),
              isActive: p.isActive !== undefined ? Boolean(p.isActive) : (defOpt?.isActive !== undefined ? Boolean(defOpt.isActive) : true),
              dimensions: p.dimensions || defOpt?.dimensions,
              series: p.series || defOpt?.series,
              leadTime: p.leadTime || defOpt?.leadTime || '10-12 Weeks',
            });
          });

          // Also ensure any base models that might not have been in an older parsed config are included
          defaultArr.forEach((defOpt: any) => {
            if (!result.some((r) => r.id === defOpt.id)) {
              result.push({ ...defOpt, isAvailable: true, isActive: true });
            }
          });

          return result;
        };

        // Merge options: if user modified or deleted options in the dashboard, respect their saved list
        const mergeOptions = (parsedArr: any[], defaultArr: any[]) => {
          if (!parsedArr || !Array.isArray(parsedArr)) return defaultArr;
          if (parsedArr.length === 0) return []; // User deleted all items or cleared list
          const result = parsedArr.map((p: any) => {
            const defOpt = defaultArr.find((d: any) => d.id === p.id);
            const isLegacyCombinedPergola =
              p.id === 'hasExteriorPergolaDeck' &&
              p.name === 'Front Entry Modular Pergola & Patio Deck';
            const baseName = isLegacyCombinedPergola ? defOpt?.name || '' : (p.name || defOpt?.name || '');
            const baseDesc = isLegacyCombinedPergola ? defOpt?.description || '' : (p.description || defOpt?.description || '');
            return {
              ...(defOpt || {}),
              ...p,
              name: cleanText(baseName) || cleanText(defOpt?.name || ''),
              color: p.color || defOpt?.color,
              badge: p.badge || defOpt?.badge,
              category: p.category || defOpt?.category,
              specDetail: isLegacyCombinedPergola
                ? defOpt?.specDetail
                : (p.specDetail !== undefined ? p.specDetail : defOpt?.specDetail),
              description: cleanText(baseDesc) || cleanText(defOpt?.description || ''),
              isAvailable: p.isAvailable !== undefined ? Boolean(p.isAvailable) : true,
              isActive: p.isActive !== undefined ? Boolean(p.isActive) : true,
              priceByModel: (() => {
                const map = {
                  ...(defOpt?.priceByModel || {}),
                  ...(p.priceByModel || {}),
                };
                if (
                  p.id === 'hasLuxuryBathPod' &&
                  (map['expandable-10ft'] === 4200 ||
                    map['expandable-10ft'] === 54600 ||
                    map['expandable-10ft'] === 1905 ||
                    !map['expandable-10ft'])
                ) {
                  map['expandable-10ft'] = 146.5385;
                  map['10ft'] = 146.5385;
                }
                if (
                  p.id === 'hasLuxuryBathPod' &&
                  (map['10ft'] === 4200 ||
                    map['10ft'] === 54600 ||
                    map['10ft'] === 1905 ||
                    !map['10ft'])
                ) {
                  map['10ft'] = 146.5385;
                }
                return map;
              })(),
              unitSpecs: {
                ...(defOpt?.unitSpecs || {}),
                ...(p.unitSpecs || {}),
              },
            };
          });
          defaultArr.forEach((defOpt: any) => {
            if (defOpt.id === 'hasSatelliteInternet') {
              const hasCustomSatellite = result.some((r: any) =>
                r.id === 'hasSatelliteInternet' ||
                /satellite|starlink|vsat|dish/i.test(`${r.name || ''} ${r.id || ''}`)
              );
              if (hasCustomSatellite) return;
            }
            if (!result.some((r: any) => r.id === defOpt.id)) {
              result.push({ ...defOpt, isAvailable: true, isActive: true });
            }
          });
          return result;
        };

        const mergedModels = mergeModels(parsed.models, defaults.models);
        const resolvedDefaultModelId = getActivePublicModelId(
          mergedModels,
          parsed.defaultModelId || parsed.viewerControls?.defaultModelId
        );

        return {
          ...defaults,
          ...parsed,
          defaultModelId: resolvedDefaultModelId,
          models: mergedModels,
          wallOptions: mergeOptions(parsed.wallOptions, defaults.wallOptions),
          interiorWallOptions: mergeOptions(parsed.interiorWallOptions, defaults.interiorWallOptions),
          glazingOptions: mergeOptions(parsed.glazingOptions, defaults.glazingOptions).map((g: any) => ({
            ...g,
            price: 0,
            priceByModel: {},
          })),
          interiorDoorOptions: mergeOptions(parsed.interiorDoorOptions, defaults.interiorDoorOptions),
          bathroomDoorOptions: mergeOptions(parsed.bathroomDoorOptions, defaults.bathroomDoorOptions),
          lightingOptions: mergeOptions(parsed.lightingOptions, defaults.lightingOptions),
          electricalOptions: mergeOptions(parsed.electricalOptions, defaults.electricalOptions),
          flooringOptions: mergeOptions(parsed.flooringOptions, defaults.flooringOptions),
          roofOptions: mergeOptions(parsed.roofOptions, defaults.roofOptions),
          cabinetryOptions: mergeOptions(parsed.cabinetryOptions, defaults.cabinetryOptions),
          addons: mergeOptions(parsed.addons, defaults.addons),
          floorPlanOptions: mergeOptions(parsed.floorPlanOptions, defaults.floorPlanOptions),
          branding: {
            ...defaults.branding,
            ...(parsed.branding || {}),
            brandName:
              !parsed.branding?.brandName ||
              parsed.branding.brandName === 'Boxabl' ||
              parsed.branding.brandName === 'BOXABL' ||
              parsed.branding.brandName === 'WANHAI'
                ? '10Apples'
                : parsed.branding.brandName,
            supportEmail:
              !parsed.branding?.supportEmail ||
              parsed.branding.supportEmail.includes('boxabl') ||
              parsed.branding.supportEmail.includes('wanhai')
                ? 'support@10apples.com'
                : parsed.branding.supportEmail,
          },
          viewerControls: {
            ...defaults.viewerControls,
            defaultModelId: resolvedDefaultModelId,
            ...(parsed.viewerControls || {}),
          },
          exchangeRates: {
            ...defaults.exchangeRates,
            ...(parsed.exchangeRates || {}),
            ...getStoredExchangeRates(),
            USD: 1.0,
          },
          currency: parsed.currency || 'USD',
          logistics: (() => {
            const mergedRaw = { ...defaults.logistics, ...(parsed.logistics || {}) };
            const items = getLogisticsLineItems(parsed.logistics || defaults.logistics);
            return syncLogisticsFromLineItems(mergedRaw, items);
          })(),
          paymentPlans: mergePaymentPlansConfig(parsed.paymentPlans),
        };
      } catch (e) {}
    }
    return defaults;
  });

  const updateConfig = (newConfig: any): boolean => {
    try {
      const serialized = JSON.stringify(newConfig);
      localStorage.setItem('boxabl_app_config', serialized);
      if (newConfig.currency) {
        localStorage.setItem('boxabl_active_currency', normalizeCurrency(newConfig.currency));
      }
      setConfig(newConfig);
      return true;
    } catch (e) {
      setConfig(newConfig);
      return false;
    }
  };

  const updateExchangeRate = (currCode: string, rate: number) => {
    const updatedRates = saveStoredExchangeRate(currCode, rate);
    const updated = {
      ...config,
      exchangeRates: {
        ...(config.exchangeRates || {}),
        ...updatedRates,
      },
    };
    updateConfig(updated);
  };

  const setCurrency = (newCurrency: string, optionalRate?: number) => {
    const normalized = normalizeCurrency(newCurrency);
    let updatedRates = config.exchangeRates || DEFAULT_EXCHANGE_RATES;
    if (optionalRate !== undefined && optionalRate > 0) {
      updatedRates = saveStoredExchangeRate(normalized, optionalRate);
    }
    const updated = {
      ...config,
      currency: normalized,
      exchangeRates: {
        ...updatedRates,
        USD: 1.0,
      },
    };
    try {
      localStorage.setItem('boxabl_active_currency', normalized);
      window.dispatchEvent(new CustomEvent('boxabl_currency_changed', { detail: normalized }));
    } catch (e) {}
    updateConfig(updated);
    syncOrdersCurrency(normalized);
  };

  return (
    <AppConfigContext.Provider
      value={{
        config,
        updateConfig,
        setCurrency,
        updateExchangeRate,
      }}
    >
      {children}
    </AppConfigContext.Provider>
  );
};

export const useAppConfig = () => useContext(AppConfigContext);
