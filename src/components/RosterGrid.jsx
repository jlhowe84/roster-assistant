import { useMemo, useCallback, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry, themeQuartz } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

const darkTheme = themeQuartz.withParams({
  backgroundColor: '#0f1117',
  headerBackgroundColor: '#13141b',
  headerTextColor: '#9ca3af',
  foregroundColor: '#e5e7eb',
  rowBorder: { color: '#1f2937', width: 1 },
  borderColor: '#1f2937',
  cellHorizontalPaddingScale: 0.8,
  headerFontSize: 12,
  fontSize: 13,
  rowVerticalPaddingScale: 0.9,
  accentColor: '#3b82f6',
  selectedRowBackgroundColor: '#1e3a5f22',
  oddRowBackgroundColor: '#13141b',
});

function ActionsRenderer({ data, context }) {
  const { onDelete, onToggleFlag, onResolveDuplicate } = context;
  return (
    <div className="flex items-center gap-1 h-full">
      {data.duplicate_flag && (
        <button
          onClick={() => onResolveDuplicate(data.id)}
          className="p-1 rounded hover:bg-gray-700 text-red-400 hover:text-red-300 cursor-pointer"
          title="Resolve duplicate"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <path d="M12 6v12" />
          </svg>
        </button>
      )}
      <button
        onClick={() => onToggleFlag(data.id)}
        className={`p-1 rounded hover:bg-gray-700 cursor-pointer ${
          data.needs_review ? 'text-amber-400 hover:text-amber-300' : 'text-gray-600 hover:text-gray-400'
        }`}
        title={data.needs_review ? 'Unflag' : 'Flag for review'}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill={data.needs_review ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
          <line x1="4" y1="22" x2="4" y2="15" />
        </svg>
      </button>
      <button
        onClick={() => onDelete(data.id)}
        className="p-1 rounded hover:bg-gray-700 text-gray-600 hover:text-red-400 cursor-pointer"
        title="Delete"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      </button>
    </div>
  );
}

function RosterGrid({ records, allRecords, onEdit, onDelete, onToggleFlag, onResolveDuplicate }) {
  const gridRef = useRef(null);

  const columnDefs = useMemo(() => [
    {
      headerName: '#',
      valueGetter: 'node.rowIndex + 1',
      width: 55,
      pinned: 'left',
      editable: false,
      sortable: false,
      filter: false,
      suppressHeaderMenuButton: true,
      cellStyle: { color: '#6b7280' },
    },
    {
      headerName: 'Type',
      field: 'role',
      width: 90,
      editable: true,
      cellEditor: 'agSelectCellEditor',
      cellEditorParams: { values: ['Player', 'Coach'] },
    },
    {
      headerName: 'Coach Title',
      field: 'coach_title',
      width: 130,
      editable: (params) => params.data.role === 'Coach',
      cellEditor: 'agSelectCellEditor',
      cellEditorParams: { values: ['Coach', 'Head Coach', 'Assistant Coach'] },
      cellStyle: (params) => {
        if (params.data.role !== 'Coach') return { color: '#374151' };
        return null;
      },
      valueFormatter: (params) => {
        if (params.data.role !== 'Coach') return '\u2014';
        return params.value || '';
      },
    },
    { headerName: 'First Name', field: 'first_name', width: 130, editable: true },
    { headerName: 'Last Name', field: 'last_name', width: 130, editable: true },
    { headerName: 'Division', field: 'division', width: 160, editable: true },
    { headerName: 'Team Name', field: 'team_name', width: 140, editable: true },
    { headerName: 'Grade', field: 'grade', width: 80, editable: true },
    { headerName: 'Email', field: 'email', width: 180, editable: true },
    { headerName: 'Email 2', field: 'email_2', width: 180, editable: true },
    { headerName: 'Phone', field: 'phone_1', width: 130, editable: true },
    { headerName: 'Source', field: 'source_file', width: 150, editable: false, cellStyle: { color: '#6b7280' } },
    {
      headerName: '',
      field: 'actions',
      width: 90,
      pinned: 'right',
      editable: false,
      sortable: false,
      filter: false,
      suppressHeaderMenuButton: true,
      cellRenderer: ActionsRenderer,
    },
  ], []);

  const defaultColDef = useMemo(() => ({
    sortable: true,
    filter: true,
    resizable: true,
    suppressHeaderMenuButton: true,
  }), []);

  const getRowStyle = useCallback((params) => {
    if (params.data.duplicate_flag) {
      return { backgroundColor: '#fee2e220', borderLeft: '3px solid #ef4444' };
    }
    if (params.data.needs_review) {
      return { backgroundColor: '#fef9c315', borderLeft: '3px solid #f59e0b' };
    }
    return null;
  }, []);

  const cellClassRules = useMemo(() => ({
    'low-confidence-cell': (params) => {
      if (!params.data.needs_review || !params.data.confidence) return false;
      const fieldMap = {
        first_name: 'name',
        last_name: 'name',
        team_name: 'team',
        division: 'team',
        email: 'email',
        email_2: 'email',
        role: 'role',
        coach_title: 'role',
      };
      const confKey = fieldMap[params.colDef.field];
      if (!confKey) return false;
      return (params.data.confidence[confKey] || 0) < 0.75;
    },
  }), []);

  const onCellValueChanged = useCallback((event) => {
    onEdit(event.data.id, event.colDef.field, event.newValue);
  }, [onEdit]);

  const context = useMemo(() => ({
    onDelete,
    onToggleFlag,
    onResolveDuplicate,
  }), [onDelete, onToggleFlag, onResolveDuplicate]);

  const getRowId = useCallback((params) => params.data.id, []);

  return (
    <div className="h-full w-full ag-custom-dark" style={{ display: 'flex', flexDirection: 'column' }}>
      <AgGridReact
        ref={gridRef}
        theme={darkTheme}
        rowData={records}
        columnDefs={columnDefs}
        defaultColDef={{ ...defaultColDef, cellClassRules }}
        getRowStyle={getRowStyle}
        getRowId={getRowId}
        context={context}
        onCellValueChanged={onCellValueChanged}
        animateRows={false}
        singleClickEdit={true}
        stopEditingWhenCellsLoseFocus={true}
        suppressClickEdit={false}
      />
    </div>
  );
}

export default RosterGrid;
