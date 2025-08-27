import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { X, MapPin, Calendar, Clock, User, Camera } from "lucide-react";
import { SubstationStatus } from "@/lib/types";
import { format } from "date-fns";
import { PhotoService } from "@/services/PhotoService";

interface SubstationStatusViewDialogProps {
  substationStatus: SubstationStatus | null;
  isOpen: boolean;
  onClose: () => void;
  regions?: { id: string; name: string }[];
  districts?: { id: string; name: string; regionId: string }[];
}

export function SubstationStatusViewDialog({
  substationStatus,
  isOpen,
  onClose,
  regions = [],
  districts = []
}: SubstationStatusViewDialogProps) {
  if (!substationStatus) return null;

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'in-progress':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'pending':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'rejected':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getTransformerTypeColor = (type: string) => {
    switch (type) {
      case 'PMT':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'GMT':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getBushingColor = (bushing: string) => {
    switch (bushing) {
      case 'intact':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'broken':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'cracked':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'leaking_oil':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getFuseHolderColor = (holder: string) => {
    switch (holder) {
      case 'intact':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'loose':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'burnt':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getEarthingColor = (status: string) => {
    switch (status) {
      case 'intact':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'cut':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-green-200';
    }
  };

  // Helper functions to get region and district names
  const getRegionName = (regionId: string) => {
    return regions.find(r => r.id === regionId)?.name || regionId;
  };

  const getDistrictName = (districtId: string) => {
    return districts.find(d => d.id === districtId)?.name || districtId;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto mx-2 sm:mx-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Substation Status Details
          </DialogTitle>
          <DialogDescription>
            Comprehensive view of substation inspection and status information
          </DialogDescription>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="absolute right-4 top-4"
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>

        <div className="space-y-6">
          {/* Header Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{substationStatus.substationName}</span>
                <div className="flex gap-2">
                  <Badge variant="outline" className={getStatusColor(substationStatus.status)}>
                    {substationStatus.status.replace('-', ' ')}
                  </Badge>
                  <Badge variant="outline" className={getTransformerTypeColor(substationStatus.transformerType)}>
                    {substationStatus.transformerType}
                  </Badge>
                </div>
              </CardTitle>
              <CardDescription>
                Substation #{substationStatus.substationNumber} • Rating: {substationStatus.rating}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Date</p>
                  <p className="text-xs text-muted-foreground">
                    {substationStatus.date ? format(new Date(substationStatus.date), 'dd/MM/yyyy') : 'N/A'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Time</p>
                  <p className="text-xs text-muted-foreground">{substationStatus.time || 'N/A'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Location</p>
                  <p className="text-xs text-muted-foreground">
                    {substationStatus.location || `${substationStatus.latitude?.toFixed(6)}, ${substationStatus.longitude?.toFixed(6)}` || 'N/A'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Inspector</p>
                  <p className="text-xs text-muted-foreground">{substationStatus.inspector?.name || 'N/A'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Region</p>
                <p className="text-sm">{getRegionName(substationStatus.region) || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">District/Section</p>
                <p className="text-sm">{getDistrictName(substationStatus.district) || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Substation Number</p>
                <p className="text-sm">{substationStatus.substationNumber || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Substation Name</p>
                <p className="text-sm">{substationStatus.substationName || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Rating</p>
                <p className="text-sm">{substationStatus.rating || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Transformer Type</p>
                <p className="text-sm">{substationStatus.transformerType || 'N/A'}</p>
              </div>
            </CardContent>
          </Card>

          {/* Transformer Conditions */}
          <Card>
            <CardHeader>
              <CardTitle>Transformer Conditions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Name Plate</p>
                  <Badge variant={substationStatus.transformerConditions?.namePlate ? "default" : "secondary"}>
                    {substationStatus.transformerConditions?.namePlate ? 'Present' : 'Missing'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Oil Leakage</p>
                  <Badge variant="outline">
                    {substationStatus.transformerConditions?.oilLeakage || 'N/A'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Bushing</p>
                  <Badge variant="outline" className={getBushingColor(substationStatus.transformerConditions?.bushing || '')}>
                    {substationStatus.transformerConditions?.bushing || 'N/A'}
                  </Badge>
                </div>
              </div>
              {substationStatus.transformerConditions?.notes && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Notes</p>
                  <p className="text-sm bg-muted p-3 rounded-md">
                    {substationStatus.transformerConditions.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Fuse Conditions */}
          <Card>
            <CardHeader>
              <CardTitle>Fuse Conditions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Fuse Type</p>
                  <Badge variant="outline">
                    {substationStatus.fuseConditions?.fuseType || 'N/A'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Fuse Holder</p>
                  <Badge variant="outline" className={getFuseHolderColor(substationStatus.fuseConditions?.fuseHolder || '')}>
                    {substationStatus.fuseConditions?.fuseHolder || 'N/A'}
                  </Badge>
                </div>
              </div>
              {substationStatus.fuseConditions?.notes && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Notes</p>
                  <p className="text-sm bg-muted p-3 rounded-md">
                    {substationStatus.fuseConditions.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Earthing Conditions */}
          <Card>
            <CardHeader>
              <CardTitle>Earthing Conditions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Earthing Status</p>
                  <Badge variant="outline" className={getEarthingColor(substationStatus.earthingConditions?.earthingStatus || '')}>
                    {substationStatus.earthingConditions?.earthingStatus || 'N/A'}
                  </Badge>
                </div>
              </div>
              {substationStatus.earthingConditions?.notes && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Notes</p>
                  <p className="text-sm bg-muted p-3 rounded-md">
                    {substationStatus.earthingConditions.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* General Notes */}
          {substationStatus.generalNotes && (
            <Card>
              <CardHeader>
                <CardTitle>General Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm bg-muted p-3 rounded-md">
                  {substationStatus.generalNotes}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Photos */}
          {substationStatus.images && substationStatus.images.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Camera className="h-5 w-5" />
                  Substation Photos ({substationStatus.images.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                  {substationStatus.images.map((image, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={PhotoService.getInstance().convertToProxyUrl(image)}
                        alt={`Substation photo ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 rounded-lg flex items-center justify-center">
                        <span className="text-white opacity-0 group-hover:opacity-100 text-sm font-medium">
                          Photo {index + 1}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Inspector Information */}
          <Card>
            <CardHeader>
              <CardTitle>Inspector Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Name</p>
                <p className="text-sm">{substationStatus.inspector?.name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Email</p>
                <p className="text-sm">{substationStatus.inspector?.email || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Phone</p>
                <p className="text-sm">{substationStatus.inspector?.phone || 'N/A'}</p>
              </div>
            </CardContent>
          </Card>

          {/* Metadata */}
          <Card>
            <CardHeader>
              <CardTitle>Record Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Created At</p>
                <p className="text-sm">
                  {substationStatus.createdAt ? format(new Date(substationStatus.createdAt), 'dd/MM/yyyy HH:mm') : 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Updated At</p>
                <p className="text-sm">
                  {substationStatus.updatedAt ? format(new Date(substationStatus.updatedAt), 'dd/MM/yyyy HH:mm') : 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Record ID</p>
                <p className="text-sm font-mono text-xs">{substationStatus.id}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
