import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { ChevronLeft } from "lucide-react";
import { VITAsset, VITInspectionChecklist } from "@/lib/types";
import { AssetInfoCard } from "@/components/vit/AssetInfoCard";
import { InspectionRecord } from "@/components/vit/InspectionRecord";
import { AccessControlWrapper } from '@/components/access-control/AccessControlWrapper';

export default function VITInspectionDetailsPage() {
  const { id: assetId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { vitAssets, vitInspections, regions, districts, deleteVITInspection, isLoadingVITAssets } = useData();
  
  const [asset, setAsset] = useState<VITAsset | null>(null);
  const [inspections, setInspections] = useState<VITInspectionChecklist[]>([]);
  
  // Simple effect to load asset when assetId changes
  useEffect(() => {
    if (assetId && vitAssets && vitAssets.length > 0) {
      console.log('[VITInspectionDetailsPage] Looking for asset:', assetId);
      console.log('[VITInspectionDetailsPage] Available assets:', vitAssets.length);
      
      const foundAsset = vitAssets.find(a => a.id === assetId);
      if (foundAsset) {
        console.log('[VITInspectionDetailsPage] Found asset:', foundAsset);
        setAsset(foundAsset);
        
        // Find inspections for this asset
        if (vitInspections && Array.isArray(vitInspections)) {
          const assetInspections = vitInspections.filter(i => i.vitAssetId === assetId);
          console.log('[VITInspectionDetailsPage] Found inspections:', assetInspections.length);
          setInspections(assetInspections);
        }
      } else {
        console.log('[VITInspectionDetailsPage] Asset not found:', assetId);
        toast.error("Asset not found");
        navigate("/asset-management/vit-inspection");
      }
    }
  }, [assetId, vitAssets, vitInspections, navigate]);
  
  const getRegionName = (regionId: string) => {
    const region = (regions || []).find(r => r.id === regionId);
    return region ? region.name : "Unknown";
  };
  
  const getDistrictName = (districtId: string) => {
    const district = (districts || []).find(d => d.id === districtId);
    return district ? district.name : "Unknown";
  };
  
  const handleEdit = (inspectionId: string) => {
    navigate(`/asset-management/edit-vit-inspection/${inspectionId}`);
  };
  
  const handleDelete = (inspectionId: string) => {
    if (window.confirm("Are you sure you want to delete this inspection record?")) {
      deleteVITInspection(inspectionId);
      // Update the local state to reflect the deletion
      setInspections(prev => prev.filter(i => i.id !== inspectionId));
      toast.success("Inspection record deleted successfully");
    }
  };
  
  // Show loading only when VIT assets are still loading
  if (isLoadingVITAssets || !vitAssets || vitAssets.length === 0) {
    return (
      <AccessControlWrapper type="asset">
        <Layout>
          <div className="container py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                {isLoadingVITAssets ? 'Loading switchgear data...' : 'Waiting for switchgear assets...'}
              </p>
            </div>
          </div>
        </Layout>
      </AccessControlWrapper>
    );
  }
  
  // Show asset not found if we have assets but couldn't find the specific one
  if (!asset) {
    return (
      <AccessControlWrapper type="asset">
        <Layout>
          <div className="container py-8">
            <div className="text-center">
              <p className="text-lg text-muted-foreground mb-4">Asset not found</p>
              <Button onClick={() => navigate("/asset-management/vit-inspection")}>
                Back to Switchgear Assets
              </Button>
            </div>
          </div>
        </Layout>
      </AccessControlWrapper>
    );
  }

  return (
    <AccessControlWrapper type="asset">
      <Layout>
        <div className="container py-8">
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/asset-management/vit-inspection")}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-3xl font-bold tracking-tight">Switchgear Asset Details</h1>
          </div>
          
          <div className="space-y-6">
            <AssetInfoCard
              asset={asset}
              getRegionName={getRegionName}
              getDistrictName={getDistrictName}
            />
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-semibold">Inspection Records</h2>
                <Button onClick={() => navigate(`/asset-management/vit-inspection-form/${assetId}`)}>
                  Add Inspection
                </Button>
              </div>
              
              {inspections.length === 0 ? (
                <p className="text-muted-foreground">No inspection records found</p>
              ) : (
                <div className="space-y-4">
                  {inspections.map((inspection) => (
                    <InspectionRecord
                      key={inspection.id}
                      inspection={inspection}
                      asset={asset}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                      getRegionName={getRegionName}
                      getDistrictName={getDistrictName}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Layout>
    </AccessControlWrapper>
  );
}
