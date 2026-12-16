// src/hooks/canvas/useCadTable.ts
'use client';

import { useState, useCallback, useRef } from 'react';
import * as fabric from 'fabric';
import {
  CadTableData,
  TableData,
  createEmptyTable,
  createPresetTable,
  extractTableDataFromCanvas,
  renderTableToCanvas,
  evaluateTableComputations,
  parseCSVToTableData,
  createCadTableObject,
} from '@/lib/cadTableEngine';

export {
  createEmptyTable,
  createPresetTable,
  extractTableDataFromCanvas,
  renderTableToCanvas,
  evaluateTableComputations,
  parseCSVToTableData,
  createCadTableObject,
};
export type { TableData, CadTableData };

export function useCadTable(
  canvas: fabric.Canvas | null,
  onRefresh: () => void,
  saveState: () => void
) {
  const [isTablePanelOpen, setIsTablePanelOpen] = useState(false);
  // 初期値を確実に空テーブルとして初期化（nullを防ぐ）
  const [tableData, setTableData] = useState<CadTableData>(() => createEmptyTable());

  const activeEditingTableObjRef = useRef<fabric.Object | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);

  // キャンバスから自動抽出
  const handleExtractData = useCallback(() => {
    if (!canvas) return;
    activeEditingTableObjRef.current = null;
    setIsEditingExisting(false);
    const data = extractTableDataFromCanvas(canvas);
    setTableData(data || createEmptyTable());
  }, [canvas]);

  // 白紙の表を作成
  const handleCreateEmptyTable = useCallback((rows: number = 4, cols: number = 3) => {
    activeEditingTableObjRef.current = null;
    setIsEditingExisting(false);
    const data = createEmptyTable(rows, cols);
    setTableData(data);
  }, []);

  // キャンバスに配置（または再編集による上書き更新）
  const handleRenderTable = useCallback(() => {
    if (!canvas) return;
    const currentData = tableData || createEmptyTable();

    // 既存の表を再編集中の場合: 同じ位置・角度・拡大率を引き継いで置換
    if (activeEditingTableObjRef.current && canvas.contains(activeEditingTableObjRef.current)) {
      const orig = activeEditingTableObjRef.current;
      const left = orig.left || 0;
      const top = orig.top || 0;
      const angle = orig.angle || 0;
      const scaleX = orig.scaleX || 1;
      const scaleY = orig.scaleY || 1;

      canvas.remove(orig);

      const updatedGroup = renderTableToCanvas(currentData, left, top);
      updatedGroup.set({
        angle,
        scaleX,
        scaleY,
        originX: orig.originX,
        originY: orig.originY,
      });
      updatedGroup.setCoords();

      canvas.add(updatedGroup);
      canvas.setActiveObject(updatedGroup);
      activeEditingTableObjRef.current = updatedGroup;
    } else {
      // 新規配置: 画面中央付近に配置
      const center = canvas.getCenterPoint ? canvas.getCenterPoint() : { x: 300, y: 300 };
      const tableGroup = renderTableToCanvas(currentData, center.x - 200, center.y - 100);
      canvas.add(tableGroup);
      canvas.setActiveObject(tableGroup);
      activeEditingTableObjRef.current = tableGroup;
    }

    canvas.requestRenderAll();
    saveState();
    onRefresh();
  }, [canvas, tableData, onRefresh, saveState]);

  return {
    isTablePanelOpen,
    setIsTablePanelOpen,
    isTableEditorOpen: isTablePanelOpen,
    setIsTableEditorOpen: setIsTablePanelOpen,
    tableData: tableData || createEmptyTable(),
    setTableData,
    handleExtractData,
    extractData: handleExtractData,
    handleCreateEmptyTable,
    createEmptyTable: handleCreateEmptyTable,
    handleRenderTable,
    renderTable: handleRenderTable,
    isEditingExisting,
  };
}

export default useCadTable;